import { Asset, AssetJsonParameter } from '@/data-contracts/partyassets/data-contracts';
import { AotContact, AotDetails, AssetDetailField, AssetDetailLayout, AssetDetailSection } from '@/interfaces/asset.interface';
import { Owned } from '@/interfaces/owned';
import { readResponsibleStaff } from '@/services/aot-staff.service';
import { AssetChange, changedFields } from '@/services/asset-event.service';
import { User } from '@/interfaces/users.interface';
import { getRjsfSchema, optionTitle, propertyTitle, propertyValues, RjsfSchema } from '@/services/jsonschema.service';
import { readJsonParameterValue } from '@/utils/asset-json-parameter';
import { toInternationalPhoneNumber } from '@/utils/util';
import dayjs from 'dayjs';
import 'dayjs/locale/sv';
import customParseFormat from 'dayjs/plugin/customParseFormat';

dayjs.extend(customParseFormat);

/**
 * Alcohol and tobacco (AOT) permits and notifications.
 *
 * What an AOT asset holds lives in its `jsonParameters`, written by the process that issues the
 * permit from the SupportManagement errand. Two JSON schemas describe it, one for alcohol
 * (`aot_alcohol_party_asset`) and one for tobacco (`aot_tobacco_party_asset`); they share most of
 * their structure, and a field one of them lacks is simply absent from the value.
 *
 * The details are shown in two sections: the place and what the permit allows. Which field goes
 * in which section is picked here, so the raw structure never reaches the client; a field
 * without a value is left out, and so is a section with neither fields nor a heading. The staff
 * responsible are not a section: they are sent as they are, see `aot-staff.service`.
 */

type Json = Record<string, unknown>;

interface AotAsset {
  value: Json;
  schema: RjsfSchema | null;
}

const read = ({ value, schema }: AotAsset, ...path: string[]): string[] => propertyValues(schema, value, ...path);
const title = ({ schema }: AotAsset, ...path: string[]): string | undefined => propertyTitle(schema, ...path);
const field = (values: (string | undefined)[], label?: string): AssetDetailField => ({
  ...(label && { label }),
  values: values.filter((entry): entry is string => !!entry),
});

/** The property at a path as a field: its title as the label, its texts as the values. */
const shown = (asset: AotAsset, ...path: string[]): AssetDetailField => field(read(asset, ...path), title(asset, ...path));

/** A section with its empty fields dropped, or undefined when it has neither fields nor a heading. */
const section = (
  id: string,
  fields: AssetDetailField[],
  { heading, layout }: { heading?: string; layout?: AssetDetailLayout } = {},
): AssetDetailSection | undefined => {
  const filled = fields.filter(entry => entry.values.length > 0 || entry.groups?.length);
  return filled.length > 0 || heading ? { id, ...(heading && { heading }), ...(layout && { layout }), fields: filled } : undefined;
};

const joined = (parts: (string | undefined)[], separator: string): string | undefined => parts.filter(Boolean).join(separator) || undefined;
const range = (from?: string, to?: string): string | undefined => joined([from, to], '–');
const text = (value: unknown): string | undefined => (typeof value === 'string' && value.trim() ? value.trim() : undefined);

/** The entries of a list of objects, such as the serving times. */
const entries = (value: unknown): Json[] =>
  Array.isArray(value) ? value.filter((entry): entry is Json => !!entry && typeof entry === 'object') : [];

/**
 * A stored date as Swedish text in the given format: `2026-05-01` becomes `1 maj 2026`. A day of
 * the year is stored without the year, `05-01`. A value that is not a date is shown as it is.
 */
const dateText = (value: unknown, format: string): string | undefined => {
  const stored = text(value);
  // 2000 is a leap year, so 02-29 is a valid day of the year.
  const date = dayjs(stored?.length === 5 ? `2000-${stored}` : (stored ?? ''), 'YYYY-MM-DD', 'sv', true);
  return date.isValid() ? date.format(format) : stored;
};

/** A time of day, stored as HH:mm: `11:00` becomes `11.00`. */
const clockText = (value: unknown): string | undefined => text(value)?.replace(':', '.');

/** The place the permit is for: the premises of an alcohol permit, the point of sale of a tobacco permit. */
// Where the asset keeps the place it is for: the premises of a serving permit, or a point of sale.
const placeKey = (value: Json | undefined): 'premises' | 'pointOfSale' | undefined => {
  const isObject = (entry: unknown): boolean => !!entry && typeof entry === 'object' && !Array.isArray(entry);

  if (isObject(value?.premises)) return 'premises';
  if (isObject(value?.pointOfSale)) return 'pointOfSale';
  return undefined;
};

const placeSection = (asset: AotAsset): AssetDetailSection | undefined => {
  const place = placeKey(asset.value);
  if (!place) return undefined;

  const [name] = read(asset, place, 'name');
  const [restaurantNumber] = read(asset, place, 'restaurantNumber');
  const [street] = read(asset, place, 'address', 'street');
  const [postalCode] = read(asset, place, 'address', 'postalCode');
  const [city] = read(asset, place, 'address', 'city');

  const details = section('place', [field([joined([street, joined([postalCode, city], ' ')], ', ')]), shown(asset, place, 'propertyDesignation')], {
    heading: joined([name, restaurantNumber], ', '),
  });
  // The schema has no title for the phone number and the email address together. Their field is
  // there also when both are missing, since they can be changed where they are shown.
  const contact = { ...field([...read(asset, place, 'phoneNumber'), ...read(asset, place, 'emailAddress')]), labelKey: 'contact' };

  return { id: 'place', ...details, fields: [...(details?.fields ?? []), contact] };
};

const isOutdoor = (entry: Json): boolean => entry.location === 'OUTDOOR';

/**
 * The part of the year a serving period covers: `1 maj–30 sep` for one that returns every year,
 * with the years for one between two dates, and its free text when it has no dates. Serving all
 * year round needs no line.
 */
const periodText = (period: Json): string | undefined => {
  const dates =
    period.period === 'FIXED_PERIOD'
      ? range(dateText(period.fromDate, 'D MMM YYYY'), dateText(period.toDate, 'D MMM YYYY'))
      : range(dateText(period.from, 'D MMM'), dateText(period.to, 'D MMM'));
  return dates ?? text(period.description);
};

/**
 * One line per serving time: what it applies to, then the hours. The guests are only named when
 * the permit has times for more than one kind of guest.
 */
const servingHoursLines = ({ schema }: AotAsset, hours: Json[], nameAudience: boolean): (string | undefined)[] =>
  hours.map(entry => {
    const code = nameAudience ? text(entry.audience) : undefined;
    const audience = code && (optionTitle(schema, code, 'servingHours', 'audience') ?? code);
    return joined([joined([text(entry.description), audience], ', '), range(clockText(entry.from), clockText(entry.to))], ' ');
  });

/** When serving is allowed: the periods, then the times. A single period with a single time is written on one line. */
const servingLines = (asset: AotAsset, periods: Json[], hours: Json[], nameAudience: boolean): (string | undefined)[] => {
  const dates = periods.map(periodText).filter(Boolean);
  const times = servingHoursLines(asset, hours, nameAudience).filter(Boolean);

  return dates.length === 1 && times.length === 1 ? [`${dates[0]}, ${times[0]}`] : [...dates, ...times];
};

/**
 * What the permit allows: who is served or sold to, what, where and when, side by side in
 * columns, and beneath them the conditions it is given on.
 *
 * The serving times are one field. First the periods and times for indoors, together with those
 * that say nothing of where and so apply everywhere; then those for outdoor serving, as a group
 * under the title the schema has for it.
 */
const scopeSection = (asset: AotAsset): AssetDetailSection | undefined => {
  const hours = entries(asset.value.servingHours);
  const nameAudience = new Set(hours.map(entry => text(entry.audience)).filter(Boolean)).size > 1;
  const periods = entries(asset.value.servingPeriods);
  const elsewhere = (entry: Json) => !isOutdoor(entry);
  const outdoor = servingLines(asset, periods.filter(isOutdoor), hours.filter(isOutdoor), nameAudience);
  const outdoorTitle = optionTitle(asset.schema, 'OUTDOOR', 'servingHours', 'location');

  return section(
    'scope',
    [
      shown(asset, 'servingTo'),
      shown(asset, 'beverages'),
      shown(asset, 'salesTypes'),
      // The serving area is described in free text, often one room per line.
      field(
        read(asset, 'servingArea', 'description').flatMap(description => description.split(/\r?\n/).map(text)),
        title(asset, 'servingArea'),
      ),
      {
        ...field(servingLines(asset, periods.filter(elsewhere), hours.filter(elsewhere), nameAudience), title(asset, 'servingHours')),
        ...(outdoor.length > 0 && { groups: [field(outdoor, outdoorTitle)] }),
      },
      { ...shown(asset, 'conditions'), wide: true },
    ],
    { layout: 'COLUMNS' },
  );
};

/**
 * The sections shown for an AOT asset, in the order they are shown.
 *
 * @param value the asset's JSON parameter value
 * @param schema the JSON schema of the value, used for the labels and for the titles of coded values. Without it
 *   the codes are shown, without labels.
 */
export const toAotSections = (value: Json, schema: RjsfSchema | null): AssetDetailSection[] => {
  const asset = { value, schema };

  return [placeSection(asset), scopeSection(asset)].filter((entry): entry is AssetDetailSection => !!entry);
};

/**
 * What each kind of serving permit is called. Every kind is the same type of asset, with a title
 * that does not tell them apart, so the kind is read from `servingPermitType`.
 */
const SERVING_PERMIT_NAMES: Record<string, string> = {
  PERMANENT_SERVING: 'Stadigvarande serveringstillstånd',
  TEMPORARY_SERVING_PUBLIC: 'Tillfälligt serveringstillstånd till allmänheten',
  TEMPORARY_SERVING_PRIVATE: 'Tillfälligt serveringstillstånd till slutet sällskap',
  PERMANENT_CATERING: 'Cateringtillstånd för slutna sällskap',
  FARM_SALES: 'Tillstånd för gårdsförsäljning',
  TASTING: 'Tillstånd för provsmakning',
};

const servingPermitName = (value: Json | undefined): string | undefined =>
  typeof value?.servingPermitType === 'string' ? SERVING_PERMIT_NAMES[value.servingPermitType] : undefined;

/**
 * How an AOT asset is presented where documents are listed and at the top of its page.
 *
 * The title says what the asset is, `Cateringtillstånd för slutna sällskap`: the kind of serving
 * permit when the asset names one that is known, and otherwise the asset's own title. The
 * subtitle says where and from when, `Testrestaurangen · 1 juni 2024`: a permit from the day it
 * was decided, a notification from the day it was registered, which is the day the asset was
 * issued. An asset without a place, as a catering permit may be, has the date alone.
 *
 * @param asset an asset whose ownership has been established
 * @param title the asset's title, saying what it is
 */
export const toAotPresentation = (asset: Owned<Asset>, title: string): { title: string; subtitle?: string } => {
  const value = readJsonParameterValue(asset);
  const [place] = propertyValues(null, value, placeKey(value) ?? 'pointOfSale', 'name');
  const [decided] = propertyValues(null, value, 'decision', 'decisionDate');
  const date = dateText(asset.type?.endsWith('Notification') ? asset.issued : (decided ?? asset.issued), 'D MMMM YYYY');

  const subtitle = joined([place, date], ' · ');

  return { title: servingPermitName(value) ?? title, ...(subtitle && { subtitle }) };
};

/**
 * Project an AOT asset's `jsonParameters` onto the details returned alongside it.
 * Takes `Owned<Asset>` because it reads the internal `jsonParameters` and puts them in the response.
 */
export const toAotDetails = async (asset: Owned<Asset>, user: User): Promise<AotDetails | undefined> => {
  const value = readJsonParameterValue(asset);
  if (!value) return undefined;

  const schemaId = asset.jsonParameters?.[0]?.schemaId;
  const schema = schemaId ? await getRjsfSchema(schemaId, user) : null;
  const [caseRegistrationNumber] = propertyValues(schema, value, 'caseRegistrationNumber');

  const responsibleStaff = readResponsibleStaff(asset);

  return {
    ...(caseRegistrationNumber && { caseRegistrationNumber }),
    sections: toAotSections(value, schema),
    contact: toAotContact(value),
    ...(responsibleStaff && { responsibleStaff }),
  };
};

const toAotContact = (value: Json): AotContact => {
  const place = placeKey(value) ?? 'pointOfSale';
  const [phoneNumber] = propertyValues(null, value, place, 'phoneNumber');
  const [emailAddress] = propertyValues(null, value, place, 'emailAddress');

  return { ...(phoneNumber && { phoneNumber }), ...(emailAddress && { emailAddress }) };
};

/** The contact details of the place in a set of JSON parameters, as they are stored. */
export const readAotContact = (asset: Pick<Asset, 'jsonParameters'>): AotContact => {
  return toAotContact(readJsonParameterValue(asset) ?? {});
};

export const aotContactChange = (before: AotContact, after: AotContact): AssetChange => {
  return { sourceType: 'AOT', subType: 'CONTACT', message: 'Kontaktuppgifter ändrade', fields: changedFields({ ...before }, { ...after }) };
};

/**
 * The JSON parameters of an AOT asset with the contact details of its place changed and
 * everything else as it is. partyassets replaces all JSON parameters on an update, so this is
 * the whole set to send. The phone number is stored in international format.
 *
 * @param asset an asset whose ownership has been established, read just before the update
 * @returns the JSON parameters to send, or undefined when the asset has no place to change
 */
export const withAotContact = (asset: Owned<Asset>, contact: Required<AotContact>): AssetJsonParameter[] | undefined => {
  const [parameter, ...others] = asset.jsonParameters ?? [];
  const value = readJsonParameterValue(asset);
  const place = placeKey(value);
  if (!parameter || !value || !place) return undefined;

  const changed: Json = {
    ...(value[place] as Json),
    phoneNumber: toInternationalPhoneNumber(contact.phoneNumber),
    emailAddress: contact.emailAddress.trim(),
  };

  return [{ ...parameter, value: { ...value, [place]: changed } as AssetJsonParameter['value'] }, ...others];
};
