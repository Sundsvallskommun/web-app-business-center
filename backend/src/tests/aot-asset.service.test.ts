import { Asset } from '@/data-contracts/partyassets/data-contracts';
import { asOwned, Owned } from '@/interfaces/owned';
import { toAotDetails } from '@/services/aot-asset.service';
import { describe, expect, it } from 'vitest';

const aotAsset = (value: unknown): Owned<Asset> => asOwned({ type: 'AlcoholServingPermit', jsonParameters: [{ value }] } as unknown as Asset);

describe('aot-asset.service', () => {
  describe('toAotDetails', () => {
    it('reads the case registration number', () => {
      expect(toAotDetails(aotAsset({ caseRegistrationNumber: 'AOT-2026-000123' }))).toEqual({ caseRegistrationNumber: 'AOT-2026-000123' });
    });

    it('reads a value handed over as a JSON string', () => {
      expect(toAotDetails(aotAsset('{"caseRegistrationNumber":"AOT-2026-000123"}'))).toEqual({ caseRegistrationNumber: 'AOT-2026-000123' });
    });

    it('leaves out a missing, blank or non-text case registration number', () => {
      expect(toAotDetails(aotAsset({ other: 'x' }))).toEqual({});
      expect(toAotDetails(aotAsset({ caseRegistrationNumber: '  ' }))).toEqual({});
      expect(toAotDetails(aotAsset({ caseRegistrationNumber: 123 }))).toEqual({});
    });

    it('returns undefined when there is no readable JSON parameter', () => {
      expect(toAotDetails(asOwned({} as Asset))).toBeUndefined();
      expect(toAotDetails(aotAsset('not-json'))).toBeUndefined();
      expect(toAotDetails(aotAsset(['a']))).toBeUndefined();
    });
  });
});
