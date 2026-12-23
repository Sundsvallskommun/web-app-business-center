'use client';

import { useAppContext } from '@contexts/app.context';
import { Button, Icon, Link } from '@sk-web-gui/react';
import { getRepresentingModeRoute } from '@utils/representingModeRoute';
import { ArrowLeft, CircleCheckBig } from 'lucide-react';
import NextLink from 'next/link';
import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';

/**
 * What is shown in place of a form once it has been sent and has become an errand: that it was
 * sent, where the errand can be followed, and the way back to the document.
 *
 * The form is gone when this is shown, so the heading takes the focus.
 */
export default function DocumentActionReceipt({
  title,
  text,
  onClose,
}: Readonly<{ title: string; text: string; onClose: () => void }>) {
  const { t } = useTranslation('decisions');
  const { representingMode } = useAppContext();
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    heading.current?.focus();
  }, []);

  return (
    <div className="flex flex-col gap-40" data-cy="document-action-receipt">
      <div className="flex flex-col gap-24">
        <Icon icon={<CircleCheckBig />} size={48} color="success" />
        <h1 ref={heading} tabIndex={-1} className="text-h2-sm desktop:text-h2-lg mb-0 break-words hyphens-auto">
          {title}
        </h1>
        <div className="flex flex-col gap-12">
          <p className="m-0">{text}</p>
          <p className="m-0">
            <Link as={NextLink} href={`${getRepresentingModeRoute(representingMode)}/arenden`}>
              {t('decisions:asset.actions.receipt.goToErrands')}
            </Link>
          </p>
        </div>
      </div>
      <div>
        <Button variant="secondary" leftIcon={<Icon icon={<ArrowLeft />} />} onClick={onClose}>
          {t('decisions:asset.actions.receipt.back')}
        </Button>
      </div>
    </div>
  );
}
