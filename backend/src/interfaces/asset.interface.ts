import { Asset } from '@/data-contracts/partyassets/data-contracts';

/**
 * What an asset is to this app, resolved from its partyassets `type` by `resolveAssetKind`.
 * The client branches on the kind and never on the type. OTHER is a whitelisted type
 * without anything kind specific.
 */
export const ASSET_KINDS = ['PARKING_PERMIT', 'PARATRANSIT', 'AOT', 'OTHER'] as const;
export type AssetKind = (typeof ASSET_KINDS)[number];

// Human-readable detail of a service-style asset (e.g. paratransit), resolved
// from the asset's json parameter form data against its RJSF schema.
export interface ServiceDetails {
  restyp: string[];
  transportMode: string[];
  aids: string[];
  addon: string[];
  comment: string;
  isWinterService: boolean;
}

export const ASSET_DETAIL_LAYOUTS = ['STACK', 'COLUMNS'] as const;
export type AssetDetailLayout = (typeof ASSET_DETAIL_LAYOUTS)[number];

/** Some of a field's values, set apart under a sub-heading of their own. */
export interface AssetDetailGroup {
  label?: string;
  values: string[];
}

/** One piece of an asset's details as text. */
export interface AssetDetailField {
  /** The label, taken from the asset's JSON schema. */
  label?: string;
  /**
   * Names a label in the client's translations, for a field the schema has no title for. A field
   * with neither `label` nor `labelKey` is shown without a label.
   */
  labelKey?: string;
  values: string[];
  /** Further values, shown after `values`, each group under its sub-heading. */
  groups?: AssetDetailGroup[];
  /** In a section laid out in columns, this field takes a row of its own. */
  wide?: boolean;
}

/** A block of an asset's details, shown with its `heading` when it has one. */
export interface AssetDetailSection {
  id: string;
  heading?: string;
  /** How the fields are laid out: one under the other (the default) or side by side in columns. */
  layout?: AssetDetailLayout;
  fields: AssetDetailField[];
}

/** The contact details of the place an AOT asset is for, as they are stored. */
export interface AotContact {
  phoneNumber?: string;
  emailAddress?: string;
}

export interface AotResponsiblePerson {
  firstName?: string;
  lastName?: string;
  dateOfBirth?: string;
  fromDate?: string;
  addedAt?: string;
}

export const AOT_STAFF_ROLES = ['SERVING', 'SALES'] as const;
export type AotStaffRole = (typeof AOT_STAFF_ROLES)[number];

export interface AotResponsibleStaff {
  role: AotStaffRole;
  persons: AotResponsiblePerson[];
}

// What is read from the json parameter of an alcohol and tobacco (AOT) permit or notification.
export interface AotDetails {
  /** The registration number of the errand the asset was issued from. */
  caseRegistrationNumber?: string;
  /** The details shown for the asset, in order. */
  sections: AssetDetailSection[];
  /** The contact details as they are stored, for the form that changes them. */
  contact: AotContact;
  /** The responsible persons, for the page that changes them. Only for an asset that has such persons. */
  responsibleStaff?: AotResponsibleStaff;
  /** The kind of serving permit, as the asset names it. It decides what can be done with the permit. */
  servingPermitType?: string;
}

export interface AssetDetails {
  kind: AssetKind;
  service?: ServiceDetails;
  aot?: AotDetails;
}

export type AssetWithService = Asset & AssetDetails;
