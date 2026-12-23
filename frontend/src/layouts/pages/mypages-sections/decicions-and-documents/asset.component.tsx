'use client';

import { Card } from '@components/cards/card.component';
import { DocumentDetails } from '@data-contracts/backend/data-contracts';
import { getAssetActions, getAssetStatusProps } from '@services/asset-service';
import { DocumentFact, getDocumentFacts, getDocumentSubtitle } from '@services/document-service';
import { useAppContext } from '@contexts/app.context';
import { Divider, Icon, Label } from '@sk-web-gui/react';
import { getRepresentingModeRoute } from '@utils/representingModeRoute';
import { FileCheck2 } from 'lucide-react';
import Link from 'next/link';
import { ReactNode, useContext } from 'react';
import { useTranslation } from 'react-i18next';
import { AssetsContext } from './asset-layout.component';
import ByggrDetails from './byggr-details.component';
import DocumentActions from './document-actions.component';
import DocumentAttachments from './document-attachments.component';
import PartyassetsDetails from './partyassets-details.component';

const DocumentHeader = ({
  document,
  subtitle,
  children,
}: Readonly<{
  document: DocumentDetails;
  subtitle?: string;
  children?: ReactNode;
}>) => {
  const { t } = useTranslation('decisions');
  const statusProps = getAssetStatusProps(document.status);

  return (
    <div className="flex items-start gap-x-8 desktop:gap-x-24">
      <div className="list-item-card-content-icon">
        <Icon icon={<FileCheck2 />} />
      </div>
      <div className="flex flex-col desktop:flex-row gap-x-24 gap-y-12 desktop:items-center min-w-0">
        <div className="flex flex-col gap-4 min-w-0">
          <h1 className="text-h2-sm desktop:text-h2-lg mb-0 break-words hyphens-auto">{document.title}</h1>
          {subtitle ? <span className="text-small text-dark-secondary break-words">{subtitle}</span> : null}
        </div>
        <span className="flex flex-wrap gap-8">
          {document.status ? (
            <Label rounded inverted color={statusProps.color}>
              {t(statusProps.tKey)}
            </Label>
          ) : null}
          {children}
        </span>
      </div>
    </div>
  );
};

// `children` are shown as further facts, after the ones given.
const DocumentFacts = ({ facts, children }: Readonly<{ facts: DocumentFact[]; children?: ReactNode }>) => {
  const { representingMode } = useAppContext();

  if (facts.length === 0 && !children) return null;

  return (
    <div className="flex flex-col desktop:flex-row gap-24 desktop:gap-80 flex-wrap">
      {facts.map((fact) => (
        <div key={fact.label} className="flex flex-col items-start gap-4">
          <div className="font-bold">{fact.label}</div>
          <div>
            {fact.caseReference ? (
              <Link
                href={`${getRepresentingModeRoute(representingMode)}/arenden/${encodeURIComponent(fact.caseReference)}`}
                className="text-secondary underline"
              >
                {fact.value}
              </Link>
            ) : (
              fact.value
            )}
          </div>
        </div>
      ))}
      {children}
    </div>
  );
};

export default function Asset() {
  const { t } = useTranslation('decisions');
  const { document, assetData } = useContext(AssetsContext);

  if (!document) return null;

  return (
    <>
      <Card className="px-20 py-24">
        <DocumentHeader document={document} subtitle={getDocumentSubtitle(document, t)}>
          {assetData?.service?.isWinterService ? (
            <Label rounded inverted color="info">
              {t('decisions:asset.service.winterService')}
            </Label>
          ) : null}
        </DocumentHeader>
        <Divider className="my-0" />
        <DocumentFacts facts={getDocumentFacts(document, assetData, t)}>
          {document.attachments?.length ? (
            <DocumentAttachments documentId={document.id} attachments={document.attachments} />
          ) : null}
        </DocumentFacts>
        {document.source === 'BYGGR' ? (
          <ByggrDetails document={document} />
        ) : (
          <PartyassetsDetails document={document} asset={assetData} />
        )}
      </Card>
      <DocumentActions documentId={document.id} actions={getAssetActions(assetData)} />
    </>
  );
}
