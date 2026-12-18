import { MUNICIPALITY_ID, WHITELIST_ASSET_TYPES } from '@/config';
import { getApiBase } from '@/config/api-config';
import { Errand, ExtraParameter } from '@/data-contracts/case-data/data-contracts';
import { Asset, AssetJsonParameter, AssetUpdateRequest, Status } from '@/data-contracts/partyassets/data-contracts';
import { HttpException } from '@/exceptions/HttpException';
import { AssetDetails, AssetKind, ServiceDetails } from '@/interfaces/asset.interface';
import { asOwned, Owned } from '@/interfaces/owned';
import { User } from '@/interfaces/users.interface';
import { toAotDetails } from '@/services/aot-asset.service';
import ApiService from '@/services/api.service';
import { enumTitles, getRjsfSchema } from '@/services/jsonschema.service';
import { readJsonParameterValue } from '@/utils/asset-json-parameter';
import { isSameUuid } from '@/utils/util';

const defaultApi = new ApiService();

export const isAllowedAsset = (asset: Asset): boolean => {
  return !!asset?.type && WHITELIST_ASSET_TYPES.has(asset.type);
};

// The partyassets `type` values behind each kind. This is the one place a type string is
// interpreted. A type also has to be in WHITELIST_ASSET_TYPES for its assets to be shown.
const KIND_BY_TYPE: ReadonlyMap<string, AssetKind> = new Map([
  ['PERMIT', 'PARKING_PERMIT'],
  ['PARKINGPERMIT', 'PARKING_PERMIT'],
  ['FTErrandAssets', 'PARATRANSIT'],
  ['ParatransitPermitLocal', 'PARATRANSIT'],
  ['AlcoholServingPermit', 'AOT'],
  ['TobaccoSalesPermit', 'AOT'],
  ['LowAlcoholBeerSalesNotification', 'AOT'],
  ['LowAlcoholBeerServingNotification', 'AOT'],
  ['LowAlcoholBeerSalesAndServingNotification', 'AOT'],
  ['ECigaretteSalesNotification', 'AOT'],
  ['TobaccoFreeNicotineProductSalesNotification', 'AOT'],
  ['CateringOccasionNotification', 'AOT'],
]);

export const resolveAssetKind = (asset: Pick<Asset, 'type'>): AssetKind => {
  return (asset?.type && KIND_BY_TYPE.get(asset.type)) || 'OTHER';
};

export const isParkingPermitAsset = (asset: Asset): boolean => {
  return resolveAssetKind(asset) === 'PARKING_PERMIT';
};

const HIDDEN_STATUSES: ReadonlySet<Status> = new Set([Status.DRAFT, Status.REPLACED]);

export const isVisibleStatus = (asset: Asset): boolean => {
  return !!asset?.status && !HIDDEN_STATUSES.has(asset.status);
};

const isAddressable = (asset: Asset): boolean => {
  return !!asset?.id;
};

/**
 * Strip internal fields from an asset before it is returned to a client.
 *
 * Takes `Owned<Asset>` so that serialising an asset implies it passed an ownership gate.
 *
 * @param asset an asset whose ownership has been established
 */
export const toClientAsset = (asset: Owned<Asset>): Asset => {
  const clientAsset = { ...asset };
  delete clientAsset.partyId;
  delete clientAsset.jsonParameters;
  return clientAsset;
};

export const toVisibleAssets = (assets: Asset[]): Asset[] => {
  return assets.filter(isAllowedAsset).filter(isVisibleStatus).filter(isAddressable);
};

/**
 * Fetch the assets the represented party owns and may see.
 *
 * @returns the party's visible assets, branded `Owned`. Empty when the upstream answers 404.
 * @throws `HttpException` 500 when the upstream answers without a body; other upstream errors are rethrown
 */
export const fetchOwnedAssets = async (
  partyId: string,
  user: User,
  signal?: AbortSignal,
  api: Pick<ApiService, 'get'> = defaultApi,
): Promise<Owned<Asset>[]> => {
  const url = `${getApiBase('partyassets')}/${MUNICIPALITY_ID}/assets`;

  let assets: Asset[] | undefined;
  try {
    const res = await api.get<Asset[]>({ url, signal, params: { partyId } }, user);
    assets = res.data;
  } catch (error) {
    if ((error as { status?: number })?.status === 404) {
      return [];
    }
    throw error;
  }

  if (!assets) {
    throw new HttpException(500, 'No data from API');
  }

  return toVisibleAssets(assets)
    .filter(asset => isSameUuid(asset.partyId, partyId))
    .map(asOwned);
};

/**
 * Locate one of the party's assets by its partyassets id.
 *
 * @returns the asset branded `Owned`, or undefined when it is not among the party's visible assets
 */
export const findOwnedAsset = async (
  partyId: string,
  id: string,
  user: User,
  signal?: AbortSignal,
  api: Pick<ApiService, 'get'> = defaultApi,
): Promise<Owned<Asset> | undefined> => {
  if (!id) return undefined;

  const assets = await fetchOwnedAssets(partyId, user, signal, api);
  return assets.find(asset => asset.id === id);
};

const EDITABLE_STATUSES: ReadonlySet<Status> = new Set([Status.ACTIVE, Status.TEMPORARY]);

/** partyassets only lets the parameters of an active or temporary asset be changed. */
export const isEditableAsset = (asset: Asset): boolean => {
  return !!asset?.status && EDITABLE_STATUSES.has(asset.status);
};

/**
 * Replace the JSON parameters of an asset. partyassets has no way to change a part of them, so
 * the whole set is sent: build it from an asset that was read just before this call, to carry
 * over what someone else may have changed in the meantime.
 */
export const updateAssetJsonParameters = async (
  asset: Owned<Asset>,
  jsonParameters: AssetJsonParameter[],
  user: User,
  api: Pick<ApiService, 'patch'> = defaultApi,
): Promise<void> => {
  const url = `${getApiBase('partyassets')}/${MUNICIPALITY_ID}/assets/${asset.id}`;
  await api.patch<unknown, AssetUpdateRequest>({ url, data: { jsonParameters } }, user);
};

const normalizeArray = (values: unknown): string[] => {
  const rawValues = Array.isArray(values) ? values : typeof values === 'string' ? [values] : [];

  return rawValues
    .map(value => {
      if (typeof value === 'string') return value;
      if (value && typeof value === 'object') {
        const entry = value as { value?: unknown; key?: unknown };
        return typeof entry.value === 'string' ? entry.value : typeof entry.key === 'string' ? entry.key : undefined;
      }
      return undefined;
    })
    .filter((value): value is string => Boolean(value));
};

/**
 * Project an asset's `jsonParameters` onto the service details returned alongside it.
 *
 * Takes `Owned<Asset>` for the same reason as {@link toClientAsset}: it reads the internal
 * `jsonParameters` that `toClientAsset` strips, and puts the applicant's answers in the response.
 *
 * @param asset an asset whose ownership has been established
 */
export const toServiceDetails = async (asset: Owned<Asset>, user: User): Promise<ServiceDetails | undefined> => {
  const formData = readJsonParameterValue(asset);
  if (!formData) return undefined;

  const schemaId = asset.jsonParameters?.[0]?.schemaId;
  const schema = schemaId ? await getRjsfSchema(schemaId, user) : null;

  return {
    restyp: enumTitles(schema, 'type', normalizeArray(formData.type)),
    transportMode: enumTitles(schema, 'transportMode', normalizeArray(formData.transportMode)),
    aids: enumTitles(schema, 'mobilityAids', normalizeArray(formData.mobilityAids)),
    addon: enumTitles(schema, 'additionalAids', normalizeArray(formData.additionalAids)),
    comment: typeof formData.notes === 'string' ? formData.notes : '',
    isWinterService: formData.isWinterService === 'ja' || formData.isWinterService === true || formData.validityType === 'vinterfardtjanst',
  };
};

/**
 * Resolve an asset's kind and read the details that kind carries.
 *
 * Each kind has its own mapper for the asset's `jsonParameters`, and an asset is only ever read
 * by the mapper of its kind. Takes `Owned<Asset>` for the same reason as {@link toServiceDetails}.
 *
 * @param asset an asset whose ownership has been established
 */
export const toAssetDetails = async (asset: Owned<Asset>, user: User): Promise<AssetDetails> => {
  const kind = resolveAssetKind(asset);

  switch (kind) {
    case 'PARATRANSIT': {
      const service = await toServiceDetails(asset, user);
      return { kind, ...(service && { service }) };
    }
    case 'AOT': {
      const aot = await toAotDetails(asset, user);
      return { kind, ...(aot && { aot }) };
    }
    default:
      return { kind };
  }
};

// Body of POST /assets/parkingpermit/extend (multipart/form-data fields). The
// Mina sidor renewal form stores Draken's value codes verbatim, so values pass
// through unchanged — the one exception is `circumstancesChanged`, kept on the
// legacy TRUE/FALSE wire format and converted to Draken's Y/N here.
export interface ParkingPermitRenewalBody {
  circumstancesChanged?: string; // 'TRUE' | 'FALSE' -> application.renewal.changedCircumstances Y/N
  date?: string; // current permit expiration date
  walkingAids?: string; // JSON string of string[]
  caseMeaning?: string;
  capacity?: string; // 'DRIVER' | 'PASSENGER'
  reason?: string;
  walkingAbility?: string; // 'true' | 'false'
  walkingDistanceBeforeRest?: string;
  walkingDistanceMax?: string;
  duration?: string; // 'P6M' | 'P1Y' | 'P2Y' | 'P3Y' | 'P4Y' | 'P5Y' | 'P0Y'
  canBeAloneWhileParking?: string; // 'true' | 'false'
  canBeAloneWhileParkingNote?: string;
  consentContactDoctor?: string; // 'true' | 'false'
  consentViewTransportationService?: string; // 'true' | 'false'
  signingAbility?: string; // 'true' | 'false'
  medicalConfirmationRequired?: string; // 'yes' | 'no'
}

// The multi-valued walking aids are written by buildRenewalExtraParameters directly rather
// than through RENEWAL_PARAMETER_KEYS (the body carries them JSON-encoded), so the key has
// to be named here too for the inverse map to cover it.
const WALKING_AIDS_PARAMETER_KEY = 'disability.aid';

// Direct body-field -> extraParameter key map. Keys + value encodings mirror
// Draken's ExtraParametersDto (draken .../data-contracts/backend/data-contracts.ts).
const RENEWAL_PARAMETER_KEYS: Record<string, string> = {
  reason: 'application.reason',
  caseMeaning: 'caseMeaning',
  capacity: 'application.applicant.capacity',
  walkingAbility: 'disability.walkingAbility',
  walkingDistanceBeforeRest: 'disability.walkingDistance.beforeRest',
  walkingDistanceMax: 'disability.walkingDistance.max',
  duration: 'disability.duration',
  canBeAloneWhileParking: 'disability.canBeAloneWhileParking',
  canBeAloneWhileParkingNote: 'disability.canBeAloneWhileParking.note',
  consentContactDoctor: 'consent.contact.doctor',
  consentViewTransportationService: 'consent.view.transportationServiceDetails',
  signingAbility: 'application.applicant.signingAbility',
  date: 'application.renewal.expirationDate',
  medicalConfirmationRequired: 'application.renewal.medicalConfirmationRequired',
};

// Fixed summary filed when the applicant states nothing has changed since the current permit.
// The carried-over summary describes the original application rather than this renewal, so it
// is replaced instead of being refiled as if the applicant had written it for this errand.
const UNCHANGED_CIRCUMSTANCES_CASE_MEANING = 'Den sökande har angett att förutsättningarna inte har ändrats';

// Maps a Mina sidor parking-permit renewal submission to CaseData extraParameters.
// Empty fields are omitted so hidden/conditional fields simply don't appear.
export const buildRenewalExtraParameters = (body: ParkingPermitRenewalBody): ExtraParameter[] => {
  const extraParameters: ExtraParameter[] = [];

  for (const [field, key] of Object.entries(RENEWAL_PARAMETER_KEYS)) {
    const value = body[field as keyof ParkingPermitRenewalBody];
    if (value) {
      extraParameters.push({ key, values: [value] });
    }
  }

  // Renewal flag: convert the legacy TRUE/FALSE wire value to Draken's Y/N.
  if (body.circumstancesChanged === 'TRUE' || body.circumstancesChanged === 'FALSE') {
    extraParameters.push({
      key: 'application.renewal.changedCircumstances',
      values: [body.circumstancesChanged === 'TRUE' ? 'Y' : 'N'],
    });
  }

  if (body.circumstancesChanged === 'FALSE') {
    const caseMeaningIndex = extraParameters.findIndex(parameter => parameter.key === RENEWAL_PARAMETER_KEYS.caseMeaning);
    const caseMeaning: ExtraParameter = {
      key: RENEWAL_PARAMETER_KEYS.caseMeaning,
      values: [UNCHANGED_CIRCUMSTANCES_CASE_MEANING],
    };
    if (caseMeaningIndex === -1) {
      extraParameters.push(caseMeaning);
    } else {
      extraParameters[caseMeaningIndex] = caseMeaning;
    }
  }

  // Walking aids arrive as a JSON-encoded string[]; emit only when non-empty.
  if (body.walkingAids) {
    try {
      const walkingAidsArray: string[] = JSON.parse(body.walkingAids);
      if (Array.isArray(walkingAidsArray) && walkingAidsArray.length > 0) {
        extraParameters.push({ key: WALKING_AIDS_PARAMETER_KEY, values: walkingAidsArray });
      }
    } catch {
      // Invalid JSON, skip walkingAids
    }
  }

  return extraParameters;
};

export interface ParkingPermitRenewalPrefill {
  caseMeaning?: string;
  capacity?: string;
  reason?: string;
  walkingAids?: string[];
  walkingAbility?: string;
  walkingDistanceBeforeRest?: string;
  walkingDistanceMax?: string;
  duration?: string;
  canBeAloneWhileParking?: string;
  canBeAloneWhileParkingNote?: string;
  consentContactDoctor?: string;
  consentViewTransportationService?: string;
  signingAbility?: string;
  expirationDate?: string;
}

const RENEWAL_KEYS_TO_FIELDS: Record<string, string> = {
  ...Object.fromEntries(Object.entries(RENEWAL_PARAMETER_KEYS).map(([field, key]) => [key, field])),
  [WALKING_AIDS_PARAMETER_KEY]: 'walkingAids',
};

const firstValue = (values?: string[]): string | undefined => {
  const value = values?.[0];
  return value ? value : undefined;
};

/**
 * Map a CaseData errand's extraParameters back onto the renewal form model.
 *
 * Unknown keys (Draken's own `process.*` / `artefact.*` bookkeeping) are ignored, and the permit's
 * expiry is taken from the asset since the origin errand carries no renewal date. Takes
 * `Owned<Errand>` because it produces the response payload holding the applicant's medical answers.
 *
 * @param errand an errand whose ownership has been established
 * @param validTo expiry date of the permit being renewed
 */
export const buildRenewalPrefill = (errand: Owned<Pick<Errand, 'extraParameters'>>, validTo?: string): ParkingPermitRenewalPrefill => {
  const prefill: ParkingPermitRenewalPrefill = {};

  for (const parameter of errand?.extraParameters ?? []) {
    const field = parameter.key ? RENEWAL_KEYS_TO_FIELDS[parameter.key] : undefined;
    if (!field) continue;

    if (field === 'walkingAids') {
      const aids = (parameter.values ?? []).filter(Boolean);
      if (aids.length > 0) prefill.walkingAids = aids;
      continue;
    }

    if (field === 'date' || field === 'circumstancesChanged' || field === 'medicalConfirmationRequired') continue;

    const value = firstValue(parameter.values);
    if (value !== undefined) {
      (prefill as Record<string, unknown>)[field] = value;
    }
  }

  if (validTo) {
    prefill.expirationDate = validTo;
  }

  return prefill;
};
