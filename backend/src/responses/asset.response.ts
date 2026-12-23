import { Status } from '@/data-contracts/partyassets/data-contracts';
import {
  AotContact as AotContactType,
  AotDetails as AotDetailsType,
  AotResponsiblePerson as AotResponsiblePersonType,
  AotResponsibleStaff as AotResponsibleStaffType,
  AotStaffRole,
  AOT_STAFF_ROLES,
  ASSET_DETAIL_LAYOUTS,
  ASSET_KINDS,
  AssetDetailField as AssetDetailFieldType,
  AssetDetailGroup as AssetDetailGroupType,
  AssetDetailLayout,
  AssetDetailSection as AssetDetailSectionType,
  AssetKind,
  AssetWithService,
  ServiceDetails as ServiceDetailsType,
} from '@/interfaces/asset.interface';
import { ApiResponse } from '@/interfaces/service';
import { ParkingPermitRenewalPrefill as ParkingPermitRenewalPrefillType } from '@/services/asset.service';
import { Type } from 'class-transformer';
import { IsBoolean, IsEnum, IsIn, IsOptional, IsString, ValidateNested } from 'class-validator';

class ServiceDetails implements ServiceDetailsType {
  @IsString({ each: true })
  restyp!: string[];
  @IsString({ each: true })
  transportMode!: string[];
  @IsString({ each: true })
  aids!: string[];
  @IsString({ each: true })
  addon!: string[];
  @IsString()
  comment!: string;
  @IsBoolean()
  isWinterService!: boolean;
}

class AssetDetailGroup implements AssetDetailGroupType {
  @IsString()
  @IsOptional()
  label?: string;
  @IsString({ each: true })
  values!: string[];
}

class AssetDetailField implements AssetDetailFieldType {
  @IsString()
  @IsOptional()
  label?: string;
  @IsString()
  @IsOptional()
  labelKey?: string;
  @IsString({ each: true })
  values!: string[];
  @ValidateNested({ each: true })
  @Type(() => AssetDetailGroup)
  @IsOptional()
  groups?: AssetDetailGroup[];
  @IsBoolean()
  @IsOptional()
  wide?: boolean;
}

class AssetDetailSection implements AssetDetailSectionType {
  @IsString()
  id!: string;
  @IsString()
  @IsOptional()
  heading?: string;
  @IsIn(ASSET_DETAIL_LAYOUTS)
  @IsOptional()
  layout?: AssetDetailLayout;
  @ValidateNested({ each: true })
  @Type(() => AssetDetailField)
  fields!: AssetDetailField[];
}

class AotContact implements AotContactType {
  @IsString()
  @IsOptional()
  phoneNumber?: string;
  @IsString()
  @IsOptional()
  emailAddress?: string;
}

class AotResponsiblePerson implements AotResponsiblePersonType {
  @IsString()
  @IsOptional()
  firstName?: string;
  @IsString()
  @IsOptional()
  lastName?: string;
  @IsString()
  @IsOptional()
  dateOfBirth?: string;
  @IsString()
  @IsOptional()
  fromDate?: string;
  @IsString()
  @IsOptional()
  addedAt?: string;
}

class AotResponsibleStaff implements AotResponsibleStaffType {
  @IsIn(AOT_STAFF_ROLES)
  role!: AotStaffRole;
  @ValidateNested({ each: true })
  @Type(() => AotResponsiblePerson)
  persons!: AotResponsiblePerson[];
}

class AotDetails implements AotDetailsType {
  @IsString()
  @IsOptional()
  caseRegistrationNumber?: string;
  @ValidateNested({ each: true })
  @Type(() => AssetDetailSection)
  sections!: AssetDetailSection[];
  @ValidateNested()
  @Type(() => AotContact)
  contact!: AotContact;
  @ValidateNested()
  @Type(() => AotResponsibleStaff)
  @IsOptional()
  responsibleStaff?: AotResponsibleStaff;
  @IsString()
  @IsOptional()
  servingPermitType?: string;
}

// DTO mirroring the part of the external partyassets `Asset` contract that the
// frontend actually consumes, plus the kind this backend resolves for the asset
// and the details read for that kind. Declared here (instead of importing the raw
// generated contract into the frontend) so the type is exposed through this
// backend's OpenAPI and regenerated into the frontend via `generate:contracts`.
// Fields not used by the frontend (jsonParameters, additionalParameters) are
// intentionally omitted to avoid pulling in nested contract types.
export class Asset implements AssetWithService {
  @IsString()
  @IsOptional()
  id?: string;
  @IsString()
  @IsOptional()
  assetId?: string;
  @IsString()
  @IsOptional()
  origin?: string;
  @IsString()
  @IsOptional()
  partyId?: string;
  @IsString()
  @IsOptional()
  type?: string;
  @IsString()
  @IsOptional()
  issued?: string;
  @IsString()
  @IsOptional()
  validTo?: string;
  @IsEnum(Status)
  @IsOptional()
  status?: Status;
  @IsString()
  @IsOptional()
  statusReason?: string;
  @IsString()
  @IsOptional()
  description?: string;
  @IsString()
  @IsOptional()
  replacesId?: string;
  @IsIn(ASSET_KINDS)
  kind!: AssetKind;
  @ValidateNested()
  @Type(() => ServiceDetails)
  @IsOptional()
  service?: ServiceDetails;
  @ValidateNested()
  @Type(() => AotDetails)
  @IsOptional()
  aot?: AotDetails;
}

export class AssetsApiResponse implements ApiResponse<AssetWithService[]> {
  @ValidateNested({ each: true })
  @Type(() => Asset)
  data!: Asset[];
  @IsString()
  message!: string;
}

class ParkingPermitRenewalPrefill implements ParkingPermitRenewalPrefillType {
  @IsString()
  @IsOptional()
  caseMeaning?: string;
  @IsString()
  @IsOptional()
  capacity?: string;
  @IsString()
  @IsOptional()
  reason?: string;
  @IsString({ each: true })
  @IsOptional()
  walkingAids?: string[];
  @IsString()
  @IsOptional()
  walkingAbility?: string;
  @IsString()
  @IsOptional()
  walkingDistanceBeforeRest?: string;
  @IsString()
  @IsOptional()
  walkingDistanceMax?: string;
  @IsString()
  @IsOptional()
  duration?: string;
  @IsString()
  @IsOptional()
  canBeAloneWhileParking?: string;
  @IsString()
  @IsOptional()
  canBeAloneWhileParkingNote?: string;
  @IsString()
  @IsOptional()
  consentContactDoctor?: string;
  @IsString()
  @IsOptional()
  consentViewTransportationService?: string;
  @IsString()
  @IsOptional()
  signingAbility?: string;
  @IsString()
  @IsOptional()
  expirationDate?: string;
}

export class ParkingPermitRenewalPrefillApiResponse implements ApiResponse<ParkingPermitRenewalPrefillType> {
  @ValidateNested()
  @Type(() => ParkingPermitRenewalPrefill)
  data!: ParkingPermitRenewalPrefillType;
  @IsString()
  message!: string;
}
