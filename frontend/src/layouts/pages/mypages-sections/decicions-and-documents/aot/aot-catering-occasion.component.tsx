'use client';

import { Card } from '@components/cards/card.component';
import { Alert, Button, Icon, Link } from '@sk-web-gui/react';
import { ArrowLeft } from 'lucide-react';
import { useContext, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AssetsContext } from '../asset-layout.component';
import DocumentActionReceipt from '../document-action-receipt.component';
import AotCateringOccasionForm from './aot-catering-occasion-form.component';

// The notification a holder of a catering permit sends before each occasion: what applies, the
// form, and a receipt once it is sent. One occasion at a time.
export default function AotCateringOccasion({ onClose }: Readonly<{ onClose: () => void }>) {
  const { t } = useTranslation('decisions');
  const { assetData, document } = useContext(AssetsContext);
  const [isSent, setIsSent] = useState(false);
  const text = (key: string) => t(`decisions:aot.cateringOccasion.${key}`);

  if (isSent) {
    return (
      <Card className="px-20 desktop:px-32 desktop:py-40">
        <DocumentActionReceipt title={text('sentTitle')} text={text('sentText')} onClose={onClose} />
      </Card>
    );
  }

  return (
    <Card className="px-20 desktop:px-32 desktop:py-40">
      <div className="flex flex-col gap-40">
        <div className="flex flex-col gap-12">
          <h1 className="text-h2-sm desktop:text-h2-lg mb-0 break-words hyphens-auto">{text('title')}</h1>
          {/* The permit the notification is made on. */}
          {document ? <span className="font-bold break-words">{document.title}</span> : null}
          <p>{text('description')}</p>
        </div>

        <Alert type="info">
          <Alert.Icon />
          <Alert.Content>
            <Alert.Content.Title>{text('info.title')}</Alert.Content.Title>
            <Alert.Content.Description>
              {text('info.text')} {text('info.fee')}{' '}
              <Link
                external
                href="https://sundsvall.se/kommun/jobb-och-foretagande/tillstand-regler-och-tillsyn/alkohol-tobak-och-nikotinprodukter"
              >
                {text('info.priceList')}
              </Link>
            </Alert.Content.Description>
          </Alert.Content>
        </Alert>

        <AotCateringOccasionForm
          assetId={assetData?.id}
          back={
            <Button type="button" variant="secondary" leftIcon={<Icon icon={<ArrowLeft />} />} onClick={onClose}>
              {text('back')}
            </Button>
          }
          onSent={() => setIsSent(true)}
        />
      </div>
    </Card>
  );
}
