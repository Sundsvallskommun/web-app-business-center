import { fetchShownAttachments, getShownAttachmentAsBase64 } from '@/services/asset-attachment.service';
import { mockUser } from './helpers/fixtures';
import { createMockApiService } from './helpers/mockApiService';

const ASSET_ID = 'asset-1';

const CERTIFICATE = { id: 'attachment-1', fileName: 'tillstandsbevis.pdf', mimeType: 'application/pdf', category: 'Tillståndsbevis' };
const INTERNAL_NOTE = { id: 'attachment-2', fileName: 'anteckning.pdf', mimeType: 'application/pdf', category: 'Anteckning' };
const UNCATEGORISED = { id: 'attachment-3', fileName: 'fil.pdf', mimeType: 'application/pdf' };

describe('asset-attachment.service', () => {
  describe('fetchShownAttachments', () => {
    it('keeps only the attachments of a category the party may see', async () => {
      const api = createMockApiService();
      api.get.mockResolvedValue({ data: [CERTIFICATE, INTERNAL_NOTE, UNCATEGORISED] });

      await expect(fetchShownAttachments(ASSET_ID, 'AOT', mockUser, undefined, api)).resolves.toEqual([CERTIFICATE]);
      expect(api.get.mock.calls[0][0].url).toMatch(/\/assets\/asset-1\/attachments$/);
    });

    it('asks nothing of partyassets for a kind of asset that shows no attachments', async () => {
      const api = createMockApiService();

      await expect(fetchShownAttachments(ASSET_ID, 'PARKING_PERMIT', mockUser, undefined, api)).resolves.toEqual([]);
      expect(api.get).not.toHaveBeenCalled();
    });

    it('has no attachments when partyassets does not know the asset', async () => {
      const api = createMockApiService();
      api.get.mockRejectedValue({ status: 404 });

      await expect(fetchShownAttachments(ASSET_ID, 'AOT', mockUser, undefined, api)).resolves.toEqual([]);
    });
  });

  describe('getShownAttachmentAsBase64', () => {
    it('returns the content of an attachment the party may see', async () => {
      const api = createMockApiService();
      api.get.mockResolvedValueOnce({ data: [CERTIFICATE] }).mockResolvedValueOnce({ data: Buffer.from('content') });

      const base64 = await getShownAttachmentAsBase64(ASSET_ID, 'AOT', CERTIFICATE.id, mockUser, undefined, api);

      expect(base64).toBe(Buffer.from('content').toString('base64'));
      expect(api.get.mock.calls[1][0]).toMatchObject({ responseType: 'arraybuffer' });
      expect(api.get.mock.calls[1][0].url).toMatch(/\/assets\/asset-1\/attachments\/attachment-1$/);
    });

    it('never downloads an attachment that is hidden from the party', async () => {
      const api = createMockApiService();
      api.get.mockResolvedValue({ data: [CERTIFICATE, INTERNAL_NOTE] });

      await expect(getShownAttachmentAsBase64(ASSET_ID, 'AOT', INTERNAL_NOTE.id, mockUser, undefined, api)).resolves.toBeNull();
      expect(api.get).toHaveBeenCalledTimes(1);
    });
  });
});
