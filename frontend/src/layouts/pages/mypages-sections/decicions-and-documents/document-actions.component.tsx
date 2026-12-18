'use client';

import { useAppContext } from '@contexts/app.context';
import { ASSET_ACTION_PATHS, AssetAction } from '@services/asset-service';
import { Card } from '@sk-web-gui/react';
import { getRepresentingModeRoute } from '@utils/representingModeRoute';
import NextLink from 'next/link';
import { useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';

/** Where a document is shown, and where each of its actions is. */
export const useDocumentRoutes = (documentId: string) => {
  const { representingMode } = useAppContext();
  const router = useRouter();
  const documentRoute = `${getRepresentingModeRoute(representingMode)}/beslut-och-dokument/${documentId}`;
  const actionRoute = (action: AssetAction) => `${documentRoute}/${ASSET_ACTION_PATHS[action]}`;

  return {
    documentRoute,
    actionRoute,
    open: (action: AssetAction) => router.push(actionRoute(action)),
    close: () => router.push(documentRoute),
  };
};

export default function DocumentActions({
  documentId,
  actions,
}: Readonly<{ documentId: string; actions: AssetAction[] }>) {
  const { t } = useTranslation('decisions');
  const { actionRoute } = useDocumentRoutes(documentId);

  if (actions.length === 0) return null;

  return (
    <section className="mt-40" aria-labelledby="document-actions-heading" data-cy="document-actions">
      <h2 id="document-actions-heading" className="text-h3-sm desktop:text-h3-md mb-24">
        {t('decisions:asset.actions.heading')}
      </h2>
      <ul className="m-0 p-0 list-none grid grid-cols-1 medium-device:grid-cols-2 desktop:grid-cols-3 gap-24">
        {actions.map((action) => (
          <li key={action}>
            <Card
              as={NextLink}
              href={actionRoute(action)}
              color="vattjom"
              invert
              useHoverEffect
              className="[&_.sk-card-body-wrapper]:grow"
              data-cy={`document-action-${action}`}
            >
              <Card.Body className="pt-24 grow">
                <Card.Header>
                  <h3 className="!line-clamp-none !mt-0 !text-base font-bold break-words">
                    {t(`decisions:asset.actions.${action}.title`)}
                  </h3>
                </Card.Header>
                <Card.Text>
                  <p className="!line-clamp-none !text-small break-words">
                    {t(`decisions:asset.actions.${action}.description`)}
                  </p>
                </Card.Text>
              </Card.Body>
            </Card>
          </li>
        ))}
      </ul>
    </section>
  );
}
