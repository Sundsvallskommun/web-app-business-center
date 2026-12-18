import { Asset, AssetJsonParameter } from '@/data-contracts/partyassets/data-contracts';
import { HttpException } from '@/exceptions/HttpException';
import { AotResponsiblePerson, AotResponsibleStaff, AotStaffRole } from '@/interfaces/asset.interface';
import { Owned } from '@/interfaces/owned';
import { AssetChange } from '@/services/asset-event.service';
import { propertyTitle, RjsfSchema } from '@/services/jsonschema.service';
import { readJsonParameterValue } from '@/utils/asset-json-parameter';
import dayjs from 'dayjs';
import customParseFormat from 'dayjs/plugin/customParseFormat';

dayjs.extend(customParseFormat);

/**
 * The persons responsible for the serving of an alcohol permit, or for the sales of a farm sales
 * permit, and the changes a permit holder can make to them: add a person and remove one.
 *
 * Both kinds are kept in the same list of the asset's JSON value. A person is a name and a date
 * of birth, never a personal identity number. The list has no ids, so a person is told apart by
 * exactly that: the name and the date of birth.
 */

const STAFF = 'responsibleServingStaff';
const STAFF_ASSET_TYPE = 'AlcoholServingPermit';
const FARM_SALES = 'FARM_SALES';
export const MINIMUM_AGE = 20;

type Json = Record<string, unknown>;
type Named = Pick<AotResponsiblePerson, 'firstName' | 'lastName' | 'dateOfBirth'>;

const text = (value: unknown): string | undefined => (typeof value === 'string' && value.trim() ? value.trim() : undefined);
const isJson = (entry: unknown): entry is Json => !!entry && typeof entry === 'object';
const stored = (value: Json | undefined): Json[] => {
  const staff = value?.[STAFF];
  return Array.isArray(staff) ? staff.filter(isJson) : [];
};

const toPerson = (entry: Json): AotResponsiblePerson => {
  const person = {
    firstName: text(entry.firstName),
    lastName: text(entry.lastName),
    dateOfBirth: text(entry.dateOfBirth),
    fromDate: text(entry.fromDate),
    addedAt: text(entry.addedAt),
  };

  return Object.fromEntries(Object.entries(person).filter(([, value]) => value));
};

const roleOf = (value: Json | undefined): AotStaffRole => (value?.servingPermitType === FARM_SALES ? 'SALES' : 'SERVING');

const sameText = (a?: string, b?: string): boolean => (a ?? '').trim().toLocaleLowerCase('sv') === (b ?? '').trim().toLocaleLowerCase('sv');

/** Whether two entries are the same person: the same name, whatever the case, and date of birth. */
export const isSamePerson = (a: Named, b: Named): boolean => {
  return sameText(a.firstName, b.firstName) && sameText(a.lastName, b.lastName) && sameText(a.dateOfBirth, b.dateOfBirth);
};

/** A day in Sweden as `YYYY-MM-DD`, whatever time zone the server runs in. */
export const swedishDate = (moment: Date): string => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Stockholm' }).format(moment);

/**
 * Whether a person born on a day has turned `MINIMUM_AGE` on another day.
 *
 * @param dateOfBirth the date of birth, `YYYY-MM-DD`
 * @param today the day to be old enough on, `YYYY-MM-DD`
 * @returns false also for a date of birth that is not a date, or is after `today`
 */
export const isOldEnough = (dateOfBirth: string, today: string): boolean => {
  if (!dayjs(dateOfBirth, 'YYYY-MM-DD', true).isValid()) return false;

  // Dates in this format sort as text.
  const latest = `${Number(today.slice(0, 4)) - MINIMUM_AGE}${today.slice(4)}`;
  return dateOfBirth <= latest;
};

/**
 * The responsible persons of an asset, and whether they are responsible for serving or sales.
 *
 * @returns undefined for an asset that does not have responsible persons: anything but an alcohol permit
 */
export const readResponsibleStaff = (asset: Pick<Asset, 'type' | 'jsonParameters'>): AotResponsibleStaff | undefined => {
  if (asset.type !== STAFF_ASSET_TYPE) return undefined;

  const value = readJsonParameterValue(asset);
  return { role: roleOf(value), persons: stored(value).map(toPerson) };
};

/** Whether the schema of an asset lets the moment a person was added be stored, beside the day. */
export const recordsAddedAt = (schema: RjsfSchema | null): boolean => !!propertyTitle(schema, STAFF, 'addedAt');

const withStaff = (asset: Owned<Asset>, change: (staff: unknown[]) => unknown[]): AssetJsonParameter[] => {
  const [parameter, ...others] = asset.jsonParameters ?? [];
  const value = readJsonParameterValue(asset);
  if (!parameter || !value || asset.type !== STAFF_ASSET_TYPE) {
    throw new HttpException(409, 'Asset cannot be changed');
  }

  // Entries of the wrong shape are not ours to drop: the stored list is changed as it is.
  const staff: unknown[] = Array.isArray(value[STAFF]) ? value[STAFF] : [];
  return [{ ...parameter, value: { ...value, [STAFF]: change(staff) } as AssetJsonParameter['value'] }, ...others];
};

/**
 * The JSON parameters of an alcohol permit with a responsible person added, and everything else
 * as it is. The day the person is responsible from is set here, to the day it is added.
 */
export const withResponsiblePerson = (asset: Owned<Asset>, person: Required<Named>, now: Date, recordAddedAt = false): AssetJsonParameter[] => {
  const today = swedishDate(now);
  if (!isOldEnough(person.dateOfBirth, today)) {
    throw new HttpException(400, `A responsible person must be at least ${MINIMUM_AGE} years old`);
  }

  return withStaff(asset, staff => {
    if (staff.some(entry => isJson(entry) && isSamePerson(toPerson(entry), person))) {
      throw new HttpException(409, 'The person is already responsible');
    }

    const added: Json = {
      firstName: person.firstName.trim(),
      lastName: person.lastName.trim(),
      dateOfBirth: person.dateOfBirth,
      fromDate: today,
      ...(recordAddedAt && { addedAt: now.toISOString() }),
    };
    return [...staff, added];
  });
};

/**
 * The JSON parameters of an alcohol permit with a responsible person removed, and everything
 * else as it is.
 */
export const withoutResponsiblePerson = (asset: Owned<Asset>, person: Named): AssetJsonParameter[] => {
  return withStaff(asset, staff => {
    const index = staff.findIndex(entry => isJson(entry) && isSamePerson(toPerson(entry), person));
    if (index < 0) {
      throw new HttpException(404, 'The person is not responsible');
    }
    if (staff.length === 1) {
      throw new HttpException(409, 'The last responsible person cannot be removed');
    }

    return staff.filter((_, at) => at !== index);
  });
};

const described = ({ firstName, lastName, dateOfBirth }: Named): string => [firstName, lastName, dateOfBirth].filter(Boolean).join(' ');

/**
 * What adding or removing a responsible person is logged as, for the case managers to see: the
 * person as text, the name and the date of birth, as the new value or as the old one.
 */
export const responsibleStaffChange = (role: AotStaffRole, change: { added: Named } | { removed: Named }): AssetChange => {
  const who = role === 'SALES' ? 'Försäljningsansvarig' : 'Serveringsansvarig';
  const added = 'added' in change;

  return {
    sourceType: 'AOT',
    subType: 'RESPONSIBLE_PERSONS',
    message: `${who} ${added ? 'tillagd' : 'borttagen'}`,
    fields: [{ key: STAFF, ...(added ? { to: described(change.added) } : { from: described(change.removed) }) }],
  };
};
