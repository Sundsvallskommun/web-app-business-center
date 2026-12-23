'use client';

import { AotContactDto } from '@data-contracts/backend/data-contracts';
import { useApi, useApiService } from '@services/api-service';
import { Button, FormControl, FormErrorMessage, FormLabel, Icon, Input, useSnackbar } from '@sk-web-gui/react';
import { Pen } from 'lucide-react';
import { useContext, useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { AssetsContext } from '../asset-layout.component';
import { Values } from '../asset-sections.component';

export const PHONE_NUMBER = /^(?=(?:\D*\d){7})[+0][0-9\s-]{6,19}$/;
export const EMAIL_ADDRESS = /^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/;

// The contact details of the place an AOT document is for, changed where they are shown: as
// text with a button to change them, or as the fields to change them in.
export default function AotContact({
  label,
  values,
  editable,
}: Readonly<{ label: string; values: string[]; editable: boolean }>) {
  const { t } = useTranslation('decisions');
  const toastMessage = useSnackbar();
  const queryClient = useApiService((s) => s.queryClient);
  const { document, assetData } = useContext(AssetsContext);
  const [isEditing, setIsEditing] = useState(false);
  const contact = assetData?.aot?.contact;
  const documentQuery = { queryKey: [`/documents/${document?.id}`] };

  const form = useForm<AotContactDto>({
    values: { phoneNumber: contact?.phoneNumber ?? '', emailAddress: contact?.emailAddress ?? '' },
    mode: 'onTouched',
  });
  const { errors } = form.formState;

  const updateContact = useApi<unknown>({ url: `/assets/${assetData?.id}/aot/contact`, method: 'patch' });

  const onSubmit = async (data: AotContactDto) => {
    try {
      await updateContact.mutateAsync(data);
      // The document is read again, so it shows what was saved.
      await queryClient.invalidateQueries(documentQuery);
      toastMessage({
        position: 'bottom',
        closeable: false,
        message: t('decisions:aot.contact.saved'),
        status: 'success',
      });
      setIsEditing(false);
    } catch {
      toastMessage({
        position: 'bottom',
        closeable: false,
        message: t('decisions:aot.contact.error'),
        status: 'error',
      });
    }
  };

  if (!isEditing) {
    return (
      <>
        {label ? <h3 className="text-base font-bold m-0">{label}</h3> : null}
        {values.length > 0 ? (
          <Values values={values} />
        ) : (
          <p className="m-0 italic">{t('decisions:aot.contact.none')}</p>
        )}
        {editable ? (
          <Button
            size="md"
            variant="secondary"
            leftIcon={<Icon icon={<Pen />} />}
            onClick={() => {
              setIsEditing(true);
              queryClient.invalidateQueries(documentQuery);
            }}
            className="mt-12"
            data-cy="aot-contact-edit"
          >
            {t('decisions:aot.contact.edit')}
          </Button>
        ) : null}
      </>
    );
  }

  return (
    <form
      onSubmit={form.handleSubmit(onSubmit)}
      className="flex flex-col gap-16 w-full max-w-[29.6rem]"
      aria-label={t('decisions:aot.contact.edit')}
      noValidate
    >
      <h3 className="text-base font-bold m-0">{t('decisions:aot.contact.edit')}</h3>
      <FormControl className="w-full" invalid={!!errors.phoneNumber}>
        <FormLabel>{t('decisions:aot.contact.phoneNumber')}</FormLabel>
        <Input
          {...form.register('phoneNumber', {
            required: t('decisions:aot.contact.phoneNumberInvalid'),
            pattern: { value: PHONE_NUMBER, message: t('decisions:aot.contact.phoneNumberInvalid') },
          })}
          type="tel"
          autoComplete="tel"
          data-cy="aot-contact-phone-number"
        />
        {errors.phoneNumber && <FormErrorMessage className="text-error">{errors.phoneNumber.message}</FormErrorMessage>}
      </FormControl>

      <FormControl className="w-full" invalid={!!errors.emailAddress}>
        <FormLabel>{t('decisions:aot.contact.emailAddress')}</FormLabel>
        <Input
          {...form.register('emailAddress', {
            required: t('decisions:aot.contact.emailAddressInvalid'),
            pattern: { value: EMAIL_ADDRESS, message: t('decisions:aot.contact.emailAddressInvalid') },
          })}
          type="email"
          autoComplete="email"
          data-cy="aot-contact-email-address"
        />
        {errors.emailAddress && (
          <FormErrorMessage className="text-error">{errors.emailAddress.message}</FormErrorMessage>
        )}
      </FormControl>

      <div className="flex gap-16">
        <Button
          variant="secondary"
          onClick={() => {
            form.reset();
            setIsEditing(false);
          }}
          data-cy="aot-contact-cancel"
        >
          {t('decisions:aot.contact.cancel')}
        </Button>
        <Button
          type="submit"
          loading={updateContact.isPending}
          loadingText={t('decisions:aot.contact.saving')}
          data-cy="aot-contact-save"
        >
          {t('decisions:aot.contact.save')}
        </Button>
      </div>
    </form>
  );
}
