import { MUNICIPALITY_ID } from '@/config';
import { getApiBase } from '@/config/api-config';
import { Event, EventType, Metadata } from '@/data-contracts/eventlog/data-contracts';
import { Asset } from '@/data-contracts/partyassets/data-contracts';
import { Owned } from '@/interfaces/owned';
import { User } from '@/interfaces/users.interface';
import ApiService from '@/services/api.service';
import { logger } from '@/utils/logger';

const defaultApi = new ApiService();

// Who wrote the event. A reader of the log filters on it, so it is the same in every environment.
const OWNER = 'MinaSidor';

/** A field of an asset that a user gave a new value. */
export interface ChangedField {
  key: string;
  from?: string;
  to?: string;
}

/**
 * A change a user made to an asset, as it is logged.
 *
 * `sourceType` and `subType` are what a reader of the log filters on: the kind of asset and the
 * part of it that was changed.
 */
export interface AssetChange {
  sourceType: string;
  subType: string;
  message: string;
  fields: ChangedField[];
}

type Values = Record<string, string | undefined>;

/** The fields whose value differs between two sets of values. */
export const changedFields = (before: Values, after: Values): ChangedField[] => {
  return [...new Set([...Object.keys(before), ...Object.keys(after)])]
    .filter(key => (before[key] ?? '') !== (after[key] ?? ''))
    .map(key => ({ key, ...(before[key] && { from: before[key] }), ...(after[key] && { to: after[key] }) }));
};

// The same keys whatever was changed, so a reader of the log needs no knowledge of the fields.
const toMetadata = (asset: Asset, { key, from, to }: ChangedField, user: User): Metadata[] => {
  const metadata = [
    { key: 'changedByPartyId', value: user.partyId },
    { key: 'changedByName', value: user.name },
    { key: 'ownerPartyId', value: asset.partyId },
    { key: 'field', value: key },
    { key: 'from', value: from },
    { key: 'to', value: to },
  ];

  // eventlog does not take a metadata entry without a value
  return metadata.filter((entry): entry is Metadata => !!entry.value);
};

/**
 * Log a change a user made to an asset, under the id of the asset, so that its case managers
 * can see what was changed, when and by whom. Each field that got a new value is an event of
 * its own, with the name of the field, the old value and the new one.
 *
 * Call it after the change has been saved. Nothing is logged when no field got a new value. A
 * failure to log is not passed on: the change is already saved, and telling the user that it
 * failed would be wrong.
 */
export const logAssetChange = async (
  asset: Owned<Asset>,
  change: AssetChange,
  user: User,
  api: Pick<ApiService, 'post'> = defaultApi,
): Promise<void> => {
  if (!asset.id) return;

  const url = `${getApiBase('eventlog')}/${MUNICIPALITY_ID}/${asset.id}`;

  for (const field of change.fields) {
    const event: Event = {
      type: EventType.UPDATE,
      owner: OWNER,
      sourceType: change.sourceType,
      subType: change.subType,
      message: change.message,
      // The history of an asset is kept: the event never expires.
      expires: null,
      metadata: toMetadata(asset, field, user),
    };

    try {
      await api.post<unknown, Event>({ url, data: event }, user);
    } catch (error) {
      logger.error(`Could not log the change of ${field.key} of asset ${asset.id}`, error);
    }
  }
};
