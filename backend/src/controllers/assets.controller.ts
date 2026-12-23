import { MUNICIPALITY_ID } from '@/config';
import { getApiBase } from '@/config/api-config';
import { AddressAddressCategoryEnum, Errand, Stakeholder, StakeholderTypeEnum } from '@/data-contracts/case-data/data-contracts';
import { Asset, AssetJsonParameter } from '@/data-contracts/partyassets/data-contracts';
import { AssetWithService } from '@/interfaces/asset.interface';
import { AttachmentCategory, CaseDataNamespace, ParkingPermitCaseType, StakeholderRole } from '@/interfaces/casedata.interface';
import { Owned } from '@/interfaces/owned';
import { AotContactDto, AotResponsiblePersonDto, AotStoredResponsiblePersonDto } from '@/dtos/asset.dto';
import { HttpException } from '@/exceptions/HttpException';
import { RequestWithUser } from '@/interfaces/auth.interface';
import { ApiResponse } from '@/interfaces/service';
import { RepresentingMode } from '@/interfaces/representing.interface';
import { User } from '@/interfaces/users.interface';
import authMiddleware from '@/middlewares/auth.middleware';
import { aotContactChange, readAotContact, withAotContact } from '@/services/aot-asset.service';
import {
  readResponsibleStaff,
  recordsAddedAt,
  responsibleStaffChange,
  withoutResponsiblePerson,
  withResponsiblePerson,
} from '@/services/aot-staff.service';
import { AssetChange, logAssetChange } from '@/services/asset-event.service';
import ApiService from '@/services/api.service';
import { findSourceErrandForAsset } from '@/services/asset-relations.service';
import {
  buildRenewalExtraParameters,
  buildRenewalPrefill,
  fetchOwnedAssets,
  findOwnedAsset,
  isEditableAsset,
  isParkingPermitAsset,
  ParkingPermitRenewalBody,
  ParkingPermitRenewalPrefill,
  resolveAssetKind,
  toAssetDetails,
  toClientAsset,
  updateAssetJsonParameters,
} from '@/services/asset.service';
import { fetchErrandById } from '@/services/casedata-errand.service';
import { getRjsfSchema } from '@/services/jsonschema.service';
import { toAttachmentMetadata, uploadErrandAttachment } from '@/services/casedata-attachment.service';
import { getCitizen } from '@/services/citizen.service';
import { buildMyPagesErrand } from '@/utils/casedata-errand-utils';
import { fileUploadOptions } from '@/utils/files/fileUploadOptions';
import { getRepresentedPartyId } from '@/utils/getRepresentedPartyId';
import { logger } from '@/utils/logger';
import { apiURL } from '@/utils/util';
import { AssetsApiResponse, ParkingPermitRenewalPrefillApiResponse } from '@/responses/asset.response';
import { Body, Controller, Get, Param, Patch, Post, Req, UploadedFiles, UseBefore } from 'routing-controllers';
import { OpenAPI, ResponseSchema } from 'routing-controllers-openapi';

interface AttachmentOptions {
  category: AttachmentCategory;
  note: string;
}

interface CreateErrandOptions {
  caseType: ParkingPermitCaseType;
  extraParameters?: Errand['extraParameters'];
  files?: Express.Multer.File[];
  attachmentOptions?: AttachmentOptions;
}

@Controller()
@UseBefore(authMiddleware)
export class AssetsController {
  private apiService = new ApiService();
  private casedataApiBase = getApiBase('case-data');

  /**
   * Resolve the partyId of the entity the caller represents.
   *
   * Every ownership check in this controller must be made against this one value, so that the
   * asset gate and the errand gate cannot end up judging against different parties.
   *
   * @param req Request object holding the session and the logged in user
   * @returns the represented partyId
   * @throws `HttpException` 400 when no party can be resolved from the session
   */
  private getPartyId(req: RequestWithUser): string {
    const { representing } = req.session ?? {};

    const partyId = getRepresentedPartyId(representing, req.user);
    if (!partyId) {
      throw new HttpException(400, 'Bad Request');
    }

    return partyId;
  }

  private async uploadAttachments(errandId: number, files: Express.Multer.File[], options: AttachmentOptions, user: User): Promise<void> {
    // Uploaded one at a time: CaseData version locks the errand, so parallel posts to the
    // same errand risk losing an attachment to a locking conflict. These forms carry one
    // or two files, so the ordering costs nothing.
    for (const file of files) {
      try {
        await uploadErrandAttachment(CaseDataNamespace.SBK_PARKING_PERMIT, errandId, file, toAttachmentMetadata(file, options), user);
      } catch (error) {
        // The errand itself is already created at this point, so log enough for support
        // to be able to add the attachment manually.
        logger.error(`Failed to upload attachment ${file.originalname} to errand ${errandId}`);
        throw error;
      }
    }
  }

  private async getApplicantStakeholder(partyId: string, user: User): Promise<Stakeholder> {
    // const citizenUrl = `${this.citizenApiBase}/${MUNICIPALITY_ID}/${partyId}`;
    // const citizenRes = await this.apiService.get<CitizenExtended>({ url: citizenUrl }, user).catch(() => null);

    // if (!citizenRes?.data) {
    //   throw new HttpException(500, 'Could not fetch citizen data');
    // }

    // const citizen = citizenRes.data;
    const citizen = await getCitizen(partyId, { user });
    const address = citizen.addresses?.find(a => a.address);

    return {
      firstName: citizen.givenname ?? '',
      lastName: citizen.lastname ?? '',
      type: StakeholderTypeEnum.PERSON,
      roles: [StakeholderRole.APPLICANT],
      personId: partyId,
      addresses: [
        {
          addressCategory: AddressAddressCategoryEnum.POSTAL_ADDRESS,
          street: address?.address ?? '',
          houseNumber: address?.addressNumber ?? '',
          postalCode: address?.postalCode ?? '',
          city: address?.city ?? '',
          country: address?.country ?? '',
          careOf: address?.co ?? '',
          apartmentNumber: address?.appartmentNumber ?? '',
        },
      ],
    };
  }

  private async createParkingPermitErrand(req: RequestWithUser, options: CreateErrandOptions): Promise<ApiResponse<{ success: boolean }>> {
    const { representing } = req.session ?? {};

    // A parking permit is always applied for by the citizen themselves: the applicant
    // stakeholder is a PERSON, so an organization partyId must never reach personId.
    if (representing?.mode !== RepresentingMode.PRIVATE) {
      throw new HttpException(400, 'Missing party-id');
    }

    const partyId = getRepresentedPartyId(representing, req.user);

    if (!partyId) {
      throw new HttpException(400, 'Missing party-id');
    }

    const stakeholder = await this.getApplicantStakeholder(partyId, req.user);

    const data = buildMyPagesErrand({
      caseType: options.caseType,
      status: {
        statusType: 'Ärende inkommit',
      },
      stakeholders: [stakeholder],
      extraParameters: options.extraParameters,
    });

    const baseURL = apiURL(this.casedataApiBase);
    const url = `${MUNICIPALITY_ID}/${CaseDataNamespace.SBK_PARKING_PERMIT}/errands`;
    const errandRes = await this.apiService.post<Errand, Errand>({ url, baseURL, data }, req.user);

    if (options.files && options.files.length > 0 && errandRes.data?.id && options.attachmentOptions) {
      await this.uploadAttachments(errandRes.data.id, options.files, options.attachmentOptions, req.user);
    }

    return { data: { success: true }, message: 'ok' };
  }

  private abortSignal(req: RequestWithUser): AbortSignal {
    const controller = new AbortController();
    req.on('aborted', () => {
      controller.abort();
      req.destroy();
    });

    return controller.signal;
  }

  /**
   * List the assets of the entity the caller represents.
   *
   * Ownership is decided in `fetchOwnedAssets`, which the documents overview shares, so the two
   * endpoints can never disagree on which assets the party may see.
   */
  @Get('/assets')
  @OpenAPI({ summary: 'Return a list of assets for current representing entity' })
  @ResponseSchema(AssetsApiResponse)
  async getAssets(@Req() req: RequestWithUser): Promise<ApiResponse<AssetWithService[]>> {
    const partyId = this.getPartyId(req);

    try {
      const assets = await fetchOwnedAssets(partyId, req.user, this.abortSignal(req));
      const data = await Promise.all(assets.map(async asset => ({ ...toClientAsset(asset), ...(await toAssetDetails(asset, req.user)) })));

      return { data, message: 'success' };
    } catch (error) {
      logger.error('Failed to list assets: ', error);
      throw new HttpException(500, 'Something went wrong');
    }
  }

  /**
   * Validate that an asset is among the assets the user actually owns
   *
   * Resolves the represented partyId from the session and looks the id up
   * among the assets `fetchOwnedAssets` returns for that party, so the asset
   * is only returned if it is found, is of a whitelisted type, has an
   * allowed status and has a partyId matching the request user's partyId.
   *
   * Every endpoint in this controller that resolves an asset by id must go
   * through this rather than fetching it directly.
   *
   * @param req Request object containing user to search assets for
   * @param id Id of the asset to locate
   * @returns the matching asset, branded as `Owned`
   * @throws `HttpException` 400 when no partyId can be resolved from the
   * session, or no asset id was given
   * @throws `HttpException` 404 when the asset is not among the user's
   * assets, is not a whitelisted type, or has a hidden status
   * @throws `HttpException` 500 on any other failure from PartyAssets
   */
  private async findOwnedAsset(req: RequestWithUser, id: string): Promise<Owned<Asset>> {
    const partyId = this.getPartyId(req);

    if (!id) {
      throw new HttpException(400, 'Bad Request');
    }

    let asset: Owned<Asset> | undefined;
    try {
      asset = await findOwnedAsset(partyId, id, req.user, this.abortSignal(req));
    } catch (error) {
      console.error(error);
      throw new HttpException(500, 'Something went wrong');
    }

    if (!asset) {
      throw new HttpException(404, 'Asset not found');
    }

    return asset;
  }

  @Get('/assets/:id/renewal-prefill')
  @OpenAPI({ summary: 'Return renewal form values taken from the errand the permit was issued from' })
  @ResponseSchema(ParkingPermitRenewalPrefillApiResponse)
  async getParkingPermitRenewalPrefill(@Req() req: RequestWithUser, @Param('id') id: string): Promise<ApiResponse<ParkingPermitRenewalPrefill>> {
    // Ownership is settled first: everything after this walks a chain of ids that would
    // otherwise let a guessed asset id pull back someone else's errand.
    const asset = await this.findOwnedAsset(req, id);

    if (!asset?.id || !isParkingPermitAsset(asset)) {
      throw new HttpException(404, 'Asset not found');
    }

    const sourceErrand = await findSourceErrandForAsset(asset, req.user);
    if (!sourceErrand) {
      return { data: { expirationDate: asset.validTo }, message: 'no source errand' };
    }

    const errand = await fetchErrandById(sourceErrand.id, sourceErrand.namespace, this.getPartyId(req), req.user);
    if (!errand) {
      return { data: { expirationDate: asset.validTo }, message: 'source errand unavailable' };
    }

    return { data: buildRenewalPrefill(errand, asset.validTo), message: 'success' };
  }

  @Patch('/assets/:id/aot/contact')
  @OpenAPI({ summary: 'Change the contact details of the place an alcohol and tobacco asset is for' })
  async updateAotContact(
    @Req() req: RequestWithUser,
    @Param('id') id: string,
    @Body() body: AotContactDto,
  ): Promise<ApiResponse<{ success: boolean }>> {
    // The asset is read here, right before it is written, so the rest of it is sent back as it is now.
    const asset = await this.findOwnedAsset(req, id);

    if (resolveAssetKind(asset) !== 'AOT') {
      throw new HttpException(404, 'Asset not found');
    }

    const jsonParameters = isEditableAsset(asset) ? withAotContact(asset, body) : undefined;
    if (!jsonParameters) {
      throw new HttpException(409, 'Asset cannot be changed');
    }

    await this.saveAssetChange(req, asset, jsonParameters, aotContactChange(readAotContact(asset), readAotContact({ jsonParameters })));

    return { data: { success: true }, message: 'success' };
  }

  @Post('/assets/:id/aot/responsible-staff')
  @OpenAPI({ summary: 'Add a person responsible for the serving or the sales of an alcohol permit' })
  async addAotResponsiblePerson(
    @Req() req: RequestWithUser,
    @Param('id') id: string,
    @Body() body: AotResponsiblePersonDto,
  ): Promise<ApiResponse<{ success: boolean }>> {
    const { asset, role } = await this.findAssetWithResponsibleStaff(req, id);
    const schemaId = asset.jsonParameters?.[0]?.schemaId;
    const schema = schemaId ? await getRjsfSchema(schemaId, req.user) : null;

    const jsonParameters = withResponsiblePerson(asset, body, new Date(), recordsAddedAt(schema));
    await this.saveAssetChange(req, asset, jsonParameters, responsibleStaffChange(role, { added: body }));

    return { data: { success: true }, message: 'success' };
  }

  // A POST and not a DELETE: the person is named in the body, which keeps the name and the date
  // of birth out of the address and so out of access logs.
  @Post('/assets/:id/aot/responsible-staff/remove')
  @OpenAPI({ summary: 'Remove a person responsible for the serving or the sales of an alcohol permit' })
  async removeAotResponsiblePerson(
    @Req() req: RequestWithUser,
    @Param('id') id: string,
    @Body() body: AotStoredResponsiblePersonDto,
  ): Promise<ApiResponse<{ success: boolean }>> {
    const { asset, role } = await this.findAssetWithResponsibleStaff(req, id);

    const jsonParameters = withoutResponsiblePerson(asset, body);
    await this.saveAssetChange(req, asset, jsonParameters, responsibleStaffChange(role, { removed: body }));

    return { data: { success: true }, message: 'success' };
  }

  // The asset is read here, right before it is written, so the rest of it is sent back as it is now.
  private async findAssetWithResponsibleStaff(req: RequestWithUser, id: string) {
    const asset = await this.findOwnedAsset(req, id);
    const staff = readResponsibleStaff(asset);

    if (!staff) {
      throw new HttpException(404, 'Asset not found');
    }
    if (!isEditableAsset(asset)) {
      throw new HttpException(409, 'Asset cannot be changed');
    }

    return { asset, role: staff.role };
  }

  // Save a change to an asset and, when it is saved, log it for the case managers.
  private async saveAssetChange(req: RequestWithUser, asset: Owned<Asset>, jsonParameters: AssetJsonParameter[], change: AssetChange): Promise<void> {
    try {
      await updateAssetJsonParameters(asset, jsonParameters, req.user);
    } catch (error) {
      logger.error('Error updating asset', error);
      throw new HttpException(500, 'Something went wrong');
    }

    await logAssetChange(asset, change, req.user);
  }

  @Post('/assets/parkingpermit/extend')
  @OpenAPI({ summary: 'Extend parking permit' })
  async extendParkingPermit(
    @Req() req: RequestWithUser,
    @Body() body: ParkingPermitRenewalBody,
    @UploadedFiles('files', { options: fileUploadOptions, required: false }) files: Express.Multer.File[],
  ): Promise<ApiResponse<{ success: boolean }>> {
    const extraParameters = buildRenewalExtraParameters(body);

    return this.createParkingPermitErrand(req, {
      caseType: ParkingPermitCaseType.RENEWAL,
      extraParameters: extraParameters.length > 0 ? extraParameters : undefined,
      files,
      attachmentOptions: {
        category: AttachmentCategory.MEDICAL_CONFIRMATION,
        note: 'Läkarintyg för parkeringstillstånd',
      },
    });
  }

  @Post('/assets/parkingpermit/lost')
  @OpenAPI({ summary: 'Report lost parking permit' })
  async reportLostParkingPermit(
    @Req() req: RequestWithUser,
    @Body() body: { policeReportNumber: string },
    @UploadedFiles('files', { options: fileUploadOptions, required: false }) files: Express.Multer.File[],
  ): Promise<ApiResponse<{ success: boolean }>> {
    return this.createParkingPermitErrand(req, {
      caseType: ParkingPermitCaseType.LOST,
      extraParameters: [
        {
          key: 'application.lostPermit.policeReportNumber',
          values: [body.policeReportNumber || ''],
        },
      ],
      files,
      attachmentOptions: {
        category: AttachmentCategory.POLICE_REPORT,
        note: 'Polisanmälan för borttappat parkeringstillstånd',
      },
    });
  }
}
