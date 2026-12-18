import { Asset } from '@/data-contracts/partyassets/data-contracts';
import { asOwned } from '@/interfaces/owned';
import { AssetChange, changedFields, logAssetChange } from '@/services/asset-event.service';
import { describe, expect, it, vi } from 'vitest';
import { mockUser } from './helpers/fixtures';

const ASSET_ID = '00000000-0000-4000-8000-000000000001';
const OWNER_PARTY_ID = '00000000-0000-4000-8000-000000000002';

const asset = asOwned({ id: ASSET_ID, partyId: OWNER_PARTY_ID } as Asset);

const change: AssetChange = {
  sourceType: 'AOT',
  subType: 'CONTACT',
  message: 'Kontaktuppgifter ändrade',
  fields: [
    { key: 'phoneNumber', from: '+46000000000', to: '+46000000001' },
    { key: 'emailAddress', to: 'test@example.com' },
  ],
};

describe('asset-event.service', () => {
  describe('changedFields', () => {
    it('lists the fields whose value differs, with the old and the new value', () => {
      const before = { phoneNumber: '+46000000000', emailAddress: 'test@example.com' };
      const after = { phoneNumber: '+46000000001', emailAddress: 'test@example.com' };

      expect(changedFields(before, after)).toEqual([{ key: 'phoneNumber', from: '+46000000000', to: '+46000000001' }]);
    });

    it('leaves out the side of a change that has no value', () => {
      expect(changedFields({}, { emailAddress: 'test@example.com' })).toEqual([{ key: 'emailAddress', to: 'test@example.com' }]);
      expect(changedFields({ emailAddress: 'test@example.com' }, {})).toEqual([{ key: 'emailAddress', from: 'test@example.com' }]);
    });

    it('returns nothing when the values are the same', () => {
      expect(changedFields({ phoneNumber: '+46000000000' }, { phoneNumber: '+46000000000', emailAddress: '' })).toEqual([]);
    });
  });

  describe('logAssetChange', () => {
    it('logs each changed field as an event under the id of the asset', async () => {
      const post = vi.fn().mockResolvedValue({ data: {} });

      await logAssetChange(asset, change, mockUser, { post });

      expect(post).toHaveBeenCalledTimes(2);
      const [{ url, data }, user] = post.mock.calls[0];
      expect(url).toMatch(new RegExp(`^eventlog/[^/]+/[^/]+/${ASSET_ID}$`));
      expect(user).toBe(mockUser);
      expect(data).toMatchObject({
        type: 'UPDATE',
        owner: 'MinaSidor',
        expires: null,
        sourceType: 'AOT',
        subType: 'CONTACT',
        message: 'Kontaktuppgifter ändrade',
      });
      expect(data.metadata).toEqual([
        { key: 'changedByPartyId', value: mockUser.partyId },
        { key: 'changedByName', value: mockUser.name },
        { key: 'ownerPartyId', value: OWNER_PARTY_ID },
        { key: 'field', value: 'phoneNumber' },
        { key: 'from', value: '+46000000000' },
        { key: 'to', value: '+46000000001' },
      ]);
      // a side without a value is left out
      expect(post.mock.calls[1][0].data.metadata.slice(3)).toEqual([
        { key: 'field', value: 'emailAddress' },
        { key: 'to', value: 'test@example.com' },
      ]);
    });

    it('logs nothing when no field got a new value', async () => {
      const post = vi.fn();

      await logAssetChange(asset, { ...change, fields: [] }, mockUser, { post });

      expect(post).not.toHaveBeenCalled();
    });

    it('does not pass a failure to log on', async () => {
      const post = vi.fn().mockRejectedValue(new Error('eventlog is down'));

      await expect(logAssetChange(asset, change, mockUser, { post })).resolves.toBeUndefined();
    });
  });
});
