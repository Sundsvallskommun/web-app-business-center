import { Asset } from '@/data-contracts/partyassets/data-contracts';
import { AssetDetails, ServiceDetails } from '@/interfaces/asset.interface';
import { DocumentStatus, DOCUMENT_STATUSES, toCompositeId } from '@/interfaces/document.interface';
import { Owned } from '@/interfaces/owned';
import { toAotPresentation } from '@/services/aot-asset.service';
import { findSourceErrandsForAsset } from '@/services/asset-relations.service';
import { fetchOwnedAssets, resolveAssetKind, toAssetDetails, toClientAsset } from '@/services/asset.service';
import { User } from '@/interfaces/users.interface';
import { DocumentSourceAdapter, DocumentSourceContext, DocumentSourceResult, SourceDocument } from './document-source';

/**
 * partyassets as a document source.
 *
 * Every visible asset the party owns becomes one document. partyassets has no decisions of its
 * own: the decisions shown under an asset come from casedata, and the link between the two is the
 * LINK relation from the errand to the asset. Each document carries the ids of the errands linked
 * to it, which is what the aggregator matches decisions on.
 */

const SOURCE = 'PARTYASSETS' as const;

const toDocumentStatus = (status?: Asset['status']): DocumentStatus | undefined =>
  status && (DOCUMENT_STATUSES as readonly string[]).includes(status) ? (status as DocumentStatus) : undefined;

// The title partyassets holds for the party wins when it is set. Otherwise the title is derived:
// the service type, then the description, then the raw type.
export const assetTitle = (asset: Pick<Asset, 'title' | 'description' | 'type'>, service?: ServiceDetails): string =>
  asset.title?.trim() || (service?.restyp?.length ? service.restyp.join(', ') : asset.description || asset.type || '');

export const toDocument = (asset: Owned<Asset>, details: Omit<AssetDetails, 'kind'> = {}, linkedErrandIds: string[] = []): SourceDocument => {
  const kind = resolveAssetKind(asset);
  const title = assetTitle(asset, details.service);

  return {
    id: toCompositeId(SOURCE, asset.id as string),
    source: SOURCE,
    title,
    // A kind may have its own way of presenting itself, in place of the title alone.
    ...(kind === 'AOT' && toAotPresentation(asset, title)),
    status: toDocumentStatus(asset.status),
    issued: asset.issued,
    validTo: asset.validTo,
    decisions: [],
    matchKeys: linkedErrandIds,
    asset: { ...toClientAsset(asset), ...details, kind },
  };
};

/**
 * The ids of the errands linked to the asset. A failed relations lookup is already logged by the
 * relations service and comes back empty, so the asset still renders, only without its decisions.
 */
const linkedErrandIds = async (asset: Owned<Asset>, user: User): Promise<string[]> => {
  const errands = await findSourceErrandsForAsset(asset, user);
  return errands.map(errand => errand.id);
};

const fetch = async (ctx: DocumentSourceContext): Promise<DocumentSourceResult> => {
  const assets = await fetchOwnedAssets(ctx.partyId, ctx.user, ctx.signal);
  const documents = await Promise.all(
    assets.map(async asset => {
      const [details, errandIds] = await Promise.all([toAssetDetails(asset, ctx.user), linkedErrandIds(asset, ctx.user)]);
      return toDocument(asset, details, errandIds);
    }),
  );

  return { documents, decisions: [] };
};

export const partyassetsSource: DocumentSourceAdapter = {
  source: SOURCE,
  fetch,
};
