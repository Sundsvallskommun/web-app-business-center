import { Asset } from '@data-contracts/backend/data-contracts';
import dayjs from 'dayjs';

const DEFAULT_PARKING_PERMIT_EXPIRY_WARNING_MONTHS = 3;

const parsedExpiryWarningMonths = parseInt(process.env.NEXT_PUBLIC_PARKING_PERMIT_EXPIRY_WARNING_MONTHS ?? '', 10);
const PARKING_PERMIT_EXPIRY_WARNING_MONTHS = Number.isFinite(parsedExpiryWarningMonths)
  ? parsedExpiryWarningMonths
  : DEFAULT_PARKING_PERMIT_EXPIRY_WARNING_MONTHS;

// Display props per status. The backend is the single authority for which
// assets/statuses are returned (DRAFT/REPLACED are filtered out server-side),
// so only the statuses that can reach the client are listed here.
const ASSET_STATUS_PROPS: Record<string, { color: string; tKey: string }> = {
  ACTIVE: { color: 'success', tKey: 'decisions:asset.status.active' },
  EXPIRED: { color: 'error', tKey: 'decisions:asset.status.expired' },
  BLOCKED: { color: 'error', tKey: 'decisions:asset.status.blocked' },
  TEMPORARY: { color: 'warning', tKey: 'decisions:asset.status.temporary' },
  REVOKED: { color: 'error', tKey: 'decisions:asset.status.revoked' },
};

export const getAssetStatusProps = (status: Asset['status']): { color: string; tKey: string } => {
  return (status && ASSET_STATUS_PROPS[status]) || { color: 'neutral', tKey: 'decisions:asset.status.unknown' };
};

// The backend resolves what an asset is from its type; the client only reads the kind.
export const isParkingPermit = (asset: Asset): boolean => {
  return asset?.kind === 'PARKING_PERMIT';
};

export const soonExpiring = (asset: Asset): boolean => {
  return !!asset?.validTo && dayjs().add(PARKING_PERMIT_EXPIRY_WARNING_MONTHS, 'month').isAfter(dayjs(asset.validTo));
};

export const formatAssetDate = (date?: string): string | undefined => {
  if (!date) return undefined;

  const parsedDate = dayjs(date);
  return parsedDate.isValid() ? parsedDate.format('D MMM YYYY') : undefined;
};

export const formatAssetValidity = (
  asset: Pick<Asset, 'issued' | 'validTo'> | undefined,
  t: (key: string, options?: Record<string, string>) => string
): string => {
  const issued = formatAssetDate(asset?.issued);
  const validTo = formatAssetDate(asset?.validTo);

  if (issued && validTo) return `${issued} - ${validTo}`;
  if (validTo) return t('decisions:asset.validity.until', { date: validTo });
  if (issued) return t('decisions:asset.validity.indefiniteFrom', { date: issued });
  return t('decisions:asset.validity.indefinite');
};

// What the user can do with an asset. Each action is a page of its own under the document:
// the value is its path, and the key names its texts in the locale (decisions:asset.actions).
export const ASSET_ACTION_PATHS = {
  LOST_PERMIT: 'borttappat',
  PERMIT_RENEWAL: 'fornya',
  SERVING_STAFF: 'serveringsansvariga',
  SALES_STAFF: 'forsaljningsansvariga',
  CATERING_OCCASION: 'cateringtillfalle',
} as const;

export type AssetAction = keyof typeof ASSET_ACTION_PATHS;

/** The actions an asset offers right now, by its kind. */
export const getAssetActions = (asset: Asset | undefined): AssetAction[] => {
  if (asset?.kind === 'PARKING_PERMIT') {
    return soonExpiring(asset) ? ['PERMIT_RENEWAL', 'LOST_PERMIT'] : ['LOST_PERMIT'];
  }
  // Nothing can be done with a permit that is no longer in force.
  if (!asset?.aot || !isEditableAsset(asset)) return [];

  const actions: AssetAction[] = [];
  // The responsible persons of an alcohol permit: for the serving, or for the sales of a farm sales permit.
  const staff = asset.aot.responsibleStaff;
  if (staff) actions.push(staff.role === 'SALES' ? 'SALES_STAFF' : 'SERVING_STAFF');
  // A catering permit has each occasion notified before it takes place.
  if (asset.aot.servingPermitType === 'PERMANENT_CATERING') actions.push('CATERING_OCCASION');

  return actions;
};

export const findAssetAction = (path: string): AssetAction | undefined => {
  return (Object.keys(ASSET_ACTION_PATHS) as AssetAction[]).find((action) => ASSET_ACTION_PATHS[action] === path);
};

const EDITABLE_STATUSES: ReadonlySet<Asset['status']> = new Set(['ACTIVE', 'TEMPORARY']);

/** The details of an asset can only be changed while it is active or temporary. */
export const isEditableAsset = (asset: Asset | undefined): boolean => {
  return EDITABLE_STATUSES.has(asset?.status);
};
