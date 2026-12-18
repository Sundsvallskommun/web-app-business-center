import { Asset } from '@/data-contracts/partyassets/data-contracts';

/**
 * The value of an asset's first JSON parameter as an object. partyassets hands it over either as
 * an object or as a JSON string.
 *
 * @returns the value, or undefined when there is none or it is not a readable JSON object
 */
export const readJsonParameterValue = (asset: Pick<Asset, 'jsonParameters'>): Record<string, unknown> | undefined => {
  const raw: unknown = asset.jsonParameters?.[0]?.value;
  if (!raw) return undefined;

  try {
    const value: unknown = typeof raw === 'string' ? JSON.parse(raw) : raw;
    return value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : undefined;
  } catch {
    return undefined;
  }
};
