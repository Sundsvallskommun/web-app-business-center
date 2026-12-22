import { Asset } from '@/data-contracts/partyassets/data-contracts';

/**
 * What an asset is to this app, resolved from its partyassets `type` by `resolveAssetKind`.
 * The client branches on the kind and never on the type. OTHER is a whitelisted type
 * without anything kind specific.
 */
export const ASSET_KINDS = ['PARKING_PERMIT', 'PARATRANSIT', 'OTHER'] as const;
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

/** The kind of an asset and the details read for that kind. `service` is only set for PARATRANSIT. */
export interface AssetDetails {
  kind: AssetKind;
  service?: ServiceDetails;
}

export type AssetWithService = Asset & AssetDetails;
