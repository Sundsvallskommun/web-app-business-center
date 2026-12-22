import { MUNICIPALITY_ID } from '@/config';
import { getApiBase } from '@/config/api-config';
import { AssetAttachment } from '@/data-contracts/partyassets/data-contracts';
import { AssetKind } from '@/interfaces/asset.interface';
import { User } from '@/interfaces/users.interface';
import ApiService from './api.service';

const defaultApi = new ApiService();

const SHOWN_CATEGORIES: Partial<Record<AssetKind, readonly string[]>> = {
  AOT: ['Tillståndsbevis'],
};

const attachmentsUrl = (assetId: string): string => `${getApiBase('partyassets')}/${MUNICIPALITY_ID}/assets/${assetId}/attachments`;

const isNotFound = (error: unknown): boolean => (error as { status?: number })?.status === 404;

/**
 * The attachments of an asset that its party may see. Nothing is asked of partyassets for a
 * kind of asset that shows none.
 */
export const fetchShownAttachments = async (
  assetId: string,
  kind: AssetKind,
  user: User,
  signal?: AbortSignal,
  api: Pick<ApiService, 'get'> = defaultApi,
): Promise<AssetAttachment[]> => {
  const shown = SHOWN_CATEGORIES[kind];
  if (!shown?.length) return [];

  try {
    const res = await api.get<AssetAttachment[]>({ url: attachmentsUrl(assetId), signal }, user);
    return (res.data ?? []).filter(attachment => !!attachment.id && !!attachment.category && shown.includes(attachment.category));
  } catch (error) {
    if (isNotFound(error)) return [];
    throw error;
  }
};

/**
 * The content of an attachment, base64 encoded. The attachment is looked up among the ones the
 * party may see first, so the id of a hidden attachment never reaches the download.
 */
export const getShownAttachmentAsBase64 = async (
  assetId: string,
  kind: AssetKind,
  attachmentId: string,
  user: User,
  signal?: AbortSignal,
  api: Pick<ApiService, 'get'> = defaultApi,
): Promise<string | null> => {
  const shown = await fetchShownAttachments(assetId, kind, user, signal, api);
  if (!shown.some(attachment => attachment.id === attachmentId)) return null;

  try {
    const url = `${attachmentsUrl(assetId)}/${attachmentId}`;
    const res = await api.get<Buffer>({ url, signal, responseType: 'arraybuffer' }, user);
    return res.data ? Buffer.from(res.data).toString('base64') : null;
  } catch (error) {
    if (isNotFound(error)) return null;
    throw error;
  }
};
