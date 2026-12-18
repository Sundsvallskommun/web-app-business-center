'use client';

import { Card } from '@components/cards/card.component';
import {
  AotResponsiblePerson,
  AotResponsiblePersonDto,
  AotStoredResponsiblePersonDto,
} from '@data-contracts/backend/data-contracts';
import { useApi, useApiService } from '@services/api-service';
import {
  Button,
  FormControl,
  FormErrorMessage,
  FormLabel,
  Icon,
  Input,
  useConfirm,
  useSnackbar,
} from '@sk-web-gui/react';
import axios from 'axios';
import dayjs from 'dayjs';
import customParseFormat from 'dayjs/plugin/customParseFormat';
import { ArrowLeft, Trash2 } from 'lucide-react';
import { useContext, useRef } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { AssetsContext } from '../asset-layout.component';
import AotStaffPersons, { nameOf } from './aot-staff-persons.component';

dayjs.extend(customParseFormat);

const MINIMUM_AGE = 20;
const DATE = 'YYYY-MM-DD';

const same = (a?: string, b?: string) =>
  (a ?? '').trim().toLocaleLowerCase('sv') === (b ?? '').trim().toLocaleLowerCase('sv');
const isSamePerson = (a: AotResponsiblePerson, b: AotResponsiblePerson) =>
  same(a.firstName, b.firstName) && same(a.lastName, b.lastName) && same(a.dateOfBirth, b.dateOfBirth);

// The persons responsible for the serving of an alcohol permit, or for the sales of a farm
// sales permit: who they are, with a way to remove one, and a form to add another.
export default function AotResponsibleStaff({ onClose }: Readonly<{ onClose: () => void }>) {
  const { t } = useTranslation('decisions');
  const toastMessage = useSnackbar();
  const confirm = useConfirm();
  const queryClient = useApiService((s) => s.queryClient);
  const { document, assetData } = useContext(AssetsContext);
  const listHeading = useRef<HTMLHeadingElement>(null);

  const staff = assetData?.aot?.responsibleStaff;
  const persons = staff?.persons ?? [];
  const role = staff?.role ?? 'SERVING';
  const text = (key: string, options?: Record<string, unknown>) =>
    t(`decisions:aot.responsibleStaff.${role}.${key}`, options);

  const form = useForm<AotResponsiblePersonDto>({
    defaultValues: { firstName: '', lastName: '', dateOfBirth: '' },
    mode: 'onTouched',
  });
  const { errors } = form.formState;

  const addPerson = useApi<unknown>({ url: `/assets/${assetData?.id}/aot/responsible-staff`, method: 'post' });
  const removePerson = useApi<unknown>({
    url: `/assets/${assetData?.id}/aot/responsible-staff/remove`,
    method: 'post',
  });

  const notify = (message: string, status: 'success' | 'error') =>
    toastMessage({ position: 'bottom', closeable: false, message, status });
  // The document is read again, so the list shows what was saved.
  const reload = () => queryClient.invalidateQueries({ queryKey: [`/documents/${document?.id}`] });

  const validDateOfBirth = (value: string) => {
    const born = dayjs(value, DATE, true);
    if (!born.isValid() || born.isAfter(dayjs())) return t('decisions:aot.responsibleStaff.dateOfBirthInvalid');
    if (born.isAfter(dayjs().subtract(MINIMUM_AGE, 'year'), 'day')) return text('minimumAge');
    return true;
  };

  const onAdd = async (data: AotResponsiblePersonDto) => {
    if (persons.some((person) => isSamePerson(person, data))) {
      form.setError('dateOfBirth', { message: t('decisions:aot.responsibleStaff.duplicate') }, { shouldFocus: true });
      return;
    }

    try {
      await addPerson.mutateAsync(data);
      await reload();
      form.reset();
      notify(text('added', { name: nameOf(data) }), 'success');
    } catch (error) {
      // The list may have changed elsewhere since it was read: it is read again.
      await reload();
      const status = axios.isAxiosError(error) ? error.response?.status : undefined;
      const refused: Record<number, string> = {
        400: text('minimumAge'),
        409: t('decisions:aot.responsibleStaff.duplicate'),
      };

      if (status && refused[status]) {
        form.setError('dateOfBirth', { message: refused[status] }, { shouldFocus: true });
      } else {
        notify(t('decisions:aot.responsibleStaff.error'), 'error');
      }
    }
  };

  const onRemove = async (person: AotResponsiblePerson) => {
    const confirmed = await confirm.showConfirmation(
      text('removeTitle'),
      t('decisions:aot.responsibleStaff.removeDescription', { name: nameOf(person) }),
      t('decisions:aot.responsibleStaff.removeConfirm'),
      t('decisions:aot.responsibleStaff.cancel'),
      'error'
    );
    if (!confirmed) return;

    try {
      const stored: AotStoredResponsiblePersonDto = {
        firstName: person.firstName,
        lastName: person.lastName,
        dateOfBirth: person.dateOfBirth,
      };
      await removePerson.mutateAsync(stored);
      await reload();
      notify(text('removed', { name: nameOf(person) }), 'success');
      // The button that was pressed is gone with the person: the list takes the focus.
      listHeading.current?.focus();
    } catch {
      // The person may already be removed elsewhere: the list is read again.
      await reload();
      notify(t('decisions:aot.responsibleStaff.error'), 'error');
    }
  };

  return (
    <Card className="px-20 desktop:px-32 desktop:py-40">
      <div className="flex flex-col gap-40">
        <div className="flex flex-col gap-12">
          <h1 className="text-h2-sm desktop:text-h2-lg mb-0 break-words hyphens-auto">{text('title')}</h1>
          <p className="m-0">{text('description')}</p>
        </div>

        <section aria-labelledby="responsible-staff-list-heading" data-cy="responsible-staff-list">
          <h2
            id="responsible-staff-list-heading"
            ref={listHeading}
            tabIndex={-1}
            className="text-h3-sm desktop:text-h3-md mb-16"
          >
            {text('listHeading')}
          </h2>
          <AotStaffPersons
            staff={{ role, persons }}
            action={(person) =>
              persons.length > 1 ? (
                <Button
                  size="sm"
                  variant="tertiary"
                  leftIcon={<Icon icon={<Trash2 />} />}
                  onClick={() => onRemove(person)}
                  disabled={removePerson.isPending}
                  aria-label={t('decisions:aot.responsibleStaff.removeNamed', { name: nameOf(person) })}
                  data-cy="responsible-staff-remove"
                >
                  {t('decisions:aot.responsibleStaff.remove')}
                </Button>
              ) : null
            }
          />
          {persons.length === 1 ? (
            <p className="mt-12 mb-0 text-small text-dark-secondary" data-cy="responsible-staff-last">
              {text('lastOne')}
            </p>
          ) : null}
        </section>

        <form
          onSubmit={form.handleSubmit(onAdd)}
          className="grid grid-cols-1 medium-device:grid-cols-2 gap-16 w-full"
          aria-labelledby="responsible-staff-add-heading"
          noValidate
          data-cy="responsible-staff-form"
        >
          <h2 id="responsible-staff-add-heading" className="col-span-full text-h3-sm desktop:text-h3-md mb-0">
            {text('addHeading')}
          </h2>
          <FormControl className="w-full" invalid={!!errors.firstName} required>
            <FormLabel>{t('decisions:aot.responsibleStaff.firstName')}</FormLabel>
            <Input
              {...form.register('firstName', {
                validate: (value) => !!value.trim() || t('decisions:aot.responsibleStaff.firstNameRequired'),
                maxLength: { value: 100, message: t('decisions:aot.responsibleStaff.nameTooLong') },
              })}
              data-cy="responsible-staff-first-name"
            />
            {errors.firstName && <FormErrorMessage className="text-error">{errors.firstName.message}</FormErrorMessage>}
          </FormControl>

          <FormControl className="w-full" invalid={!!errors.lastName} required>
            <FormLabel>{t('decisions:aot.responsibleStaff.lastName')}</FormLabel>
            <Input
              {...form.register('lastName', {
                validate: (value) => !!value.trim() || t('decisions:aot.responsibleStaff.lastNameRequired'),
                maxLength: { value: 100, message: t('decisions:aot.responsibleStaff.nameTooLong') },
              })}
              data-cy="responsible-staff-last-name"
            />
            {errors.lastName && <FormErrorMessage className="text-error">{errors.lastName.message}</FormErrorMessage>}
          </FormControl>

          <FormControl className="w-full medium-device:col-start-1" invalid={!!errors.dateOfBirth} required>
            <FormLabel>{t('decisions:aot.responsibleStaff.dateOfBirth')}</FormLabel>
            <Input
              type="date"
              max={dayjs().format(DATE)}
              {...form.register('dateOfBirth', { validate: validDateOfBirth })}
              data-cy="responsible-staff-date-of-birth"
            />
            {errors.dateOfBirth && (
              <FormErrorMessage className="text-error">{errors.dateOfBirth.message}</FormErrorMessage>
            )}
          </FormControl>

          <div className="col-span-full">
            <Button
              type="submit"
              loading={addPerson.isPending}
              loadingText={t('decisions:aot.responsibleStaff.adding')}
              data-cy="responsible-staff-add"
            >
              {t('decisions:aot.responsibleStaff.add')}
            </Button>
          </div>
        </form>

        <div>
          <Button
            variant="secondary"
            leftIcon={<Icon icon={<ArrowLeft />} />}
            onClick={onClose}
            data-cy="responsible-staff-back"
          >
            {t('decisions:aot.responsibleStaff.back')}
          </Button>
        </div>
      </div>
    </Card>
  );
}
