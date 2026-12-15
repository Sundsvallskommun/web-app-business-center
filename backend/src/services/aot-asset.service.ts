import { Asset } from '@/data-contracts/partyassets/data-contracts';
import { AotDetails } from '@/interfaces/asset.interface';
import { Owned } from '@/interfaces/owned';
import { readJsonParameterValue } from '@/utils/asset-json-parameter';

/**
 * Alcohol and tobacco (AOT) permits and notifications.
 *
 * What an AOT asset holds lives in its `jsonParameters`, written by the process that issues the
 * permit from the SupportManagement errand. Everything this app reads from it is mapped here,
 * field by field, so the raw structure never reaches the client.
 */

const text = (value: unknown): string | undefined => (typeof value === 'string' && value.trim() ? value.trim() : undefined);

/**
 * Project an AOT asset's `jsonParameters` onto the details returned alongside it.
 *
 * Takes `Owned<Asset>` because it reads the internal `jsonParameters` and puts them in the response.
 *
 * @param asset an asset whose ownership has been established
 * @returns the details, or undefined when the asset carries no readable JSON parameter
 */
export const toAotDetails = (asset: Owned<Asset>): AotDetails | undefined => {
  const value = readJsonParameterValue(asset);
  if (!value) return undefined;

  const caseRegistrationNumber = text(value.caseRegistrationNumber);

  return { ...(caseRegistrationNumber && { caseRegistrationNumber }) };
};
