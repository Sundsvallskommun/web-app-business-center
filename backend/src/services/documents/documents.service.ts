import { USE_DECISIONS } from '@/config';
import { DecisionItem, DocumentDetails, DocumentsOverview, parseCompositeId, SourceStatus } from '@/interfaces/document.interface';
import { logger } from '@/utils/logger';
import { byggrSource } from './byggr.source';
import { casedataSource } from './casedata.source';
import { DocumentSourceAdapter, DocumentSourceContext, SourceDecision, SourceDocument, toClientDecision, toClientDocument } from './document-source';
import { partyassetsSource } from './partyassets.source';

const getDocumentSources = (): DocumentSourceAdapter[] => [partyassetsSource, ...(USE_DECISIONS ? [casedataSource] : []), byggrSource];

/**
 * The key a decision and a document are matched on: a casedata errand id. Surrounding whitespace
 * is ignored; empty values never match anything.
 */
export const normalizeMatchKey = (value?: string): string | undefined => {
  const key = value?.trim();
  return key || undefined;
};

const timestamp = (date?: string): number => {
  const time = date ? new Date(date).getTime() : Number.NaN;
  return Number.isNaN(time) ? 0 : time;
};

export const sortDecisions = (decisions: DecisionItem[]): DecisionItem[] =>
  [...decisions].sort((a, b) => timestamp(b.decidedAt) - timestamp(a.decidedAt));

interface Dated {
  issued?: string;
  decisions?: { decidedAt?: string }[];
}

/**
 * When a document was last acted on: its issue date or the newest decision under it, whichever
 * is later. A byggR errand is issued on its main decision, which can be years older than the
 * latest decision on the case, and should not sink below permits issued in between.
 */
const latestActivity = (document: Dated): number =>
  Math.max(timestamp(document.issued), ...(document.decisions ?? []).map(decision => timestamp(decision.decidedAt)));

/** Newest activity first; documents without any date last. */
export const sortDocuments = <T extends Dated>(documents: T[]): T[] => [...documents].sort((a, b) => latestActivity(b) - latestActivity(a));

/**
 * Attach every decision to the documents that own it.
 *
 * A document owns a decision when one of the document's `matchKeys` equals the decision's
 * `matchKey`, both being casedata errand ids. A decision attaches to every document linked from
 * its errand. Decisions no document owns are returned as unlinked. Match keys are stripped from
 * the decisions on the way out; input arrays are not mutated.
 */
const indexDocumentsByKey = (documents: SourceDocument[]): Map<string, SourceDocument[]> => {
  const ownersByKey = new Map<string, SourceDocument[]>();

  for (const document of documents) {
    const keys = new Set(document.matchKeys.map(normalizeMatchKey).filter((key): key is string => !!key));
    for (const key of keys) {
      ownersByKey.set(key, [...(ownersByKey.get(key) ?? []), document]);
    }
  }

  return ownersByKey;
};

export const groupDecisionsByDocument = (
  documents: SourceDocument[],
  decisions: SourceDecision[],
): { documents: SourceDocument[]; unlinkedDecisions: DecisionItem[] } => {
  const grouped = documents.map(document => ({ ...document, decisions: [...document.decisions] }));
  const ownersByKey = indexDocumentsByKey(grouped);

  const unlinkedDecisions: DecisionItem[] = [];
  for (const decision of decisions) {
    const key = normalizeMatchKey(decision.matchKey);
    const owners = key ? ownersByKey.get(key) : undefined;
    const clientDecision = toClientDecision(decision);

    if (!owners?.length) {
      unlinkedDecisions.push(clientDecision);
      continue;
    }
    for (const owner of owners) {
      owner.decisions.push(clientDecision);
    }
  }

  return {
    documents: grouped.map(document => ({ ...document, decisions: sortDecisions(document.decisions) })),
    unlinkedDecisions,
  };
};

interface CollectedDocuments {
  documents: SourceDocument[];
  unlinkedDecisions: DecisionItem[];
  sources: SourceStatus[];
}

export const collectDocuments = async (
  ctx: DocumentSourceContext,
  adapters: DocumentSourceAdapter[] = getDocumentSources(),
): Promise<CollectedDocuments> => {
  const settled = await Promise.allSettled(adapters.map(adapter => adapter.fetch(ctx)));

  const documents: SourceDocument[] = [];
  const decisions: SourceDecision[] = [];
  const sources: SourceStatus[] = [];

  settled.forEach((result, index) => {
    const { source } = adapters[index];

    if (result.status === 'rejected') {
      logger.error(`Document source ${source} failed: `, result.reason);
      sources.push({ source, status: 'UNAVAILABLE' });
      return;
    }

    documents.push(...result.value.documents);
    decisions.push(...result.value.decisions);
    sources.push(...(result.value.sources ?? [{ source, status: 'OK' }]));
  });

  const grouped = groupDecisionsByDocument(documents, decisions);

  return {
    documents: sortDocuments(grouped.documents),
    unlinkedDecisions: sortDecisions(grouped.unlinkedDecisions),
    sources,
  };
};

export const getDocumentsOverview = async (ctx: DocumentSourceContext, adapters?: DocumentSourceAdapter[]): Promise<DocumentsOverview> => {
  const collected = await collectDocuments(ctx, adapters);

  return {
    documents: collected.documents.map(toClientDocument),
    unlinkedDecisions: collected.unlinkedDecisions,
    sources: collected.sources,
  };
};

const toDocumentDetails = (document: SourceDocument): DocumentDetails => ({
  ...toClientDocument(document),
  decisions: sortDecisions(document.decisions),
  ...(document.asset && { asset: document.asset }),
  ...(document.byggr && { byggr: document.byggr }),
});

export const getDocumentDetails = async (
  id: string,
  ctx: DocumentSourceContext,
  adapters: DocumentSourceAdapter[] = getDocumentSources(),
): Promise<DocumentDetails | undefined> => {
  const parsed = parseCompositeId(id);
  if (!parsed) return undefined;

  const adapter = adapters.find(candidate => candidate.source === parsed.source);
  if (!adapter) return undefined;

  const document = adapter.fetchDetails
    ? await adapter.fetchDetails(parsed.nativeId, ctx)
    : (await collectDocuments(ctx, adapters)).documents.find(candidate => candidate.id === id);

  return document ? withAttachments(toDocumentDetails(document), document, adapter, ctx) : undefined;
};

/**
 * Add the files of the document, for a source that has any. A source that fails to list them
 * leaves the document without files: the rest of the page is still worth showing.
 */
const withAttachments = async (
  details: DocumentDetails,
  document: SourceDocument,
  adapter: DocumentSourceAdapter,
  ctx: DocumentSourceContext,
): Promise<DocumentDetails> => {
  if (!adapter.fetchAttachments) return details;

  try {
    const attachments = await adapter.fetchAttachments(document, ctx);
    return attachments.length ? { ...details, attachments } : details;
  } catch (error) {
    logger.error(`The attachments of document ${document.id} could not be fetched: `, error);
    return details;
  }
};

export const getDocumentAttachment = async (
  documentId: string,
  attachmentId: string,
  ctx: DocumentSourceContext,
  adapters: DocumentSourceAdapter[] = getDocumentSources(),
): Promise<string | null> => {
  const parsed = parseCompositeId(documentId);
  if (!parsed) return null;

  const adapter = adapters.find(candidate => candidate.source === parsed.source);
  if (!adapter?.fetchAttachment) return null;

  return adapter.fetchAttachment(parsed.nativeId, attachmentId, ctx);
};

export const getDecisionAttachment = async (
  decisionId: string,
  attachmentId: string,
  ctx: DocumentSourceContext,
  adapters: DocumentSourceAdapter[] = getDocumentSources(),
): Promise<string | null> => {
  const parsed = parseCompositeId(decisionId);
  if (!parsed) return null;

  const adapter = adapters.find(candidate => candidate.source === parsed.source);
  if (!adapter?.fetchDecisionAttachment) return null;

  return adapter.fetchDecisionAttachment(parsed.nativeId, attachmentId, ctx);
};
