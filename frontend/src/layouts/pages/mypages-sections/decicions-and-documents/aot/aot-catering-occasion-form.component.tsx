'use client';

import { FormField } from '@components/form/form-field.component';
import { FormSummary } from '@components/form/form-summary.component';
import { useApi } from '@services/api-service';
import { Alert, Button, FileUpload, Input, Label, Select, Textarea, UploadFile, useSnackbar } from '@sk-web-gui/react';
import dayjs from 'dayjs';
import customParseFormat from 'dayjs/plugin/customParseFormat';
import { ComponentProps, ReactNode, useEffect, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { EMAIL_ADDRESS, PHONE_NUMBER } from './aot-contact.component';

dayjs.extend(customParseFormat);

const DATE = 'YYYY-MM-DD';
const MAX_FILE_SIZE_MB = 25;

interface CateringOccasionForm {
  premisesName: string;
  street: string;
  postalCode: string;
  city: string;
  premisesMunicipalityId: string;
  premisesPhoneNumber: string;
  premisesEmailAddress: string;
  startDate: string;
  startTime: string;
  endDate: string;
  endTime: string;
  numberOfPersons: string;
  fireSafety: string;
  otherInformation: string;
  files: UploadFile[];
}

type InputProps = ComponentProps<typeof Input.Component>;

// A date and a time that belong together: the group is what is asked for, and the date and the
// time are named within it.
const DateAndTime = ({
  id,
  legend,
  help,
  date,
  time,
  dateError,
  timeError,
}: Readonly<{
  id: string;
  legend: string;
  help?: string;
  date: InputProps;
  time: InputProps;
  dateError?: string;
  timeError?: string;
}>) => {
  const { t } = useTranslation('decisions');

  return (
    <fieldset className="m-0 p-0 border-0 min-w-0" aria-describedby={help ? `${id}-help` : undefined}>
      <legend className="sk-form-label sk-form-label-md p-0 mb-4">
        {legend} <span aria-hidden="true">*</span>
      </legend>
      {help ? (
        <p id={`${id}-help`} className="sk-form-helper-text sk-form-helper-text-md mt-0 mb-8">
          {help}
        </p>
      ) : null}
      <div className="grid grid-cols-1 medium-device:grid-cols-2 gap-16">
        <FormField label={t('decisions:aot.cateringOccasion.date')} error={dateError}>
          <Input type="date" aria-required {...date} />
        </FormField>
        <FormField label={t('decisions:aot.cateringOccasion.time')} error={timeError}>
          <Input type="time" aria-required {...time} />
        </FormField>
      </div>
    </fieldset>
  );
};

// A notification of a catering occasion in two steps: the fields are filled in, and then read
// through and sent. `back` is shown in the first step, as the way out of the form.
export default function AotCateringOccasionForm({
  assetId,
  back,
  onSent,
}: Readonly<{ assetId?: string; back: ReactNode; onSent: () => void }>) {
  const { t } = useTranslation('decisions');
  const toastMessage = useSnackbar();
  const text = (key: string, options?: Record<string, unknown>): string =>
    t(`decisions:aot.cateringOccasion.${key}`, options);

  const [isReviewing, setIsReviewing] = useState(false);
  const steps = [text('steps.fill'), text('steps.review')];
  const step = isReviewing ? 1 : 0;
  const stepper = useRef<HTMLOListElement>(null);
  const hasChangedStep = useRef(false);

  // What is shown is replaced when the step changes: the stepper takes the focus and says where one is.
  useEffect(() => {
    if (hasChangedStep.current) stepper.current?.focus();
    hasChangedStep.current = true;
  }, [isReviewing]);

  // Checked when going on to the review, and after that as each field is changed.
  const form = useForm<CateringOccasionForm>({
    defaultValues: {
      premisesName: '',
      street: '',
      postalCode: '',
      city: '',
      premisesMunicipalityId: '',
      premisesPhoneNumber: '',
      premisesEmailAddress: '',
      startDate: '',
      startTime: '',
      endDate: '',
      endTime: '',
      numberOfPersons: '',
      fireSafety: '',
      otherInformation: '',
      files: [],
    },
  });
  const { register } = form;
  const { errors } = form.formState;
  const files = form.watch('files');

  // The drawings are not an input of their own, so they are registered here to be required.
  register('files', { validate: (value) => value.length > 0 || text('drawingsRequired') });

  const notify = useApi<unknown>({
    url: `/assets/${assetId}/aot/catering-occasion`,
    method: 'post',
    axiosParameters: { headers: { 'Content-Type': 'multipart/form-data' } },
  });

  const filled = (message: string) => ({ validate: (value: string) => !!value.trim() || message });
  const matching = (pattern: RegExp, message: string, optional = false) => ({
    validate: (value: string) => (optional && !value.trim()) || pattern.test(value.trim()) || message,
  });
  // An occasion that ends today is too late to notify: it has to end tomorrow at the earliest.
  const fromDay = (first: dayjs.Dayjs, message: string) => (value: string) => {
    const date = dayjs(value, DATE, true);
    return (date.isValid() && !date.isBefore(first, 'day')) || message;
  };
  // Checked on the date the occasion ends, whichever of the four is changed.
  const endsAfterStart = () => {
    const { startDate, startTime, endDate, endTime } = form.getValues();
    if (!startDate || !startTime || !endDate || !endTime) return true;
    return `${endDate}T${endTime}` > `${startDate}T${startTime}` || text('endBeforeStart');
  };
  const today = dayjs();
  const tomorrow = today.add(1, 'day');
  const setFiles = (value: UploadFile[]) => form.setValue('files', value, { shouldValidate: true, shouldDirty: true });

  const onSubmit = async ({ files: drawings, ...answers }: CateringOccasionForm) => {
    const data = new FormData();
    Object.entries(answers).forEach(([key, value]) => data.append(key, value.trim()));
    drawings.forEach(({ file }) => data.append('files', file, file.name));

    try {
      await notify.mutateAsync(data);
      onSent();
    } catch {
      toastMessage({ position: 'bottom', closeable: false, message: text('error'), status: 'error' });
    }
  };

  const review = () => {
    const answers = form.getValues();
    return [
      { label: text('premisesName'), value: answers.premisesName.trim() },
      {
        label: text('address'),
        value: `${answers.street.trim()}, ${answers.postalCode.trim()} ${answers.city.trim()}`,
      },
      { label: text('municipality'), value: text(`municipalities.${answers.premisesMunicipalityId}`) },
      { label: text('phoneNumber'), value: answers.premisesPhoneNumber.trim() },
      { label: text('emailAddress'), value: answers.premisesEmailAddress.trim() },
      { label: text('starts'), value: text('dateAndTime', { date: answers.startDate, time: answers.startTime }) },
      { label: text('ends'), value: text('dateAndTime', { date: answers.endDate, time: answers.endTime }) },
      { label: text('numberOfPersons'), value: answers.numberOfPersons },
      { label: text('fireSafety'), value: answers.fireSafety.trim() },
      { label: text('otherInformation'), value: answers.otherInformation.trim() },
      { label: text('drawings'), value: answers.files.map(({ file }) => file.name).join('\n') },
    ];
  };

  return (
    <form
      onSubmit={form.handleSubmit((answers) => (isReviewing ? onSubmit(answers) : setIsReviewing(true)))}
      className="flex flex-col gap-40"
      aria-label={text('title')}
      noValidate
      data-cy="catering-occasion-form"
    >
      <ol
        ref={stepper}
        tabIndex={-1}
        aria-label={text('stepOf', { current: step + 1, total: steps.length, name: steps[step] })}
        className="m-0 p-0 list-none flex flex-wrap gap-8"
      >
        {steps.map((name, index) => (
          <li key={name} aria-current={index === step ? 'step' : undefined}>
            <Label rounded inverted={index !== step} color={index === step ? 'vattjom' : 'tertiary'}>
              {index + 1}. {name}
            </Label>
          </li>
        ))}
      </ol>

      {isReviewing ? (
        <div className="flex flex-col gap-24">
          <p className="m-0">{text('reviewText')}</p>
          <FormSummary rows={review()} />
          <Alert type="info">
            <Alert.Icon />
            <Alert.Content>
              <Alert.Content.Title>{text('handling.title')}</Alert.Content.Title>
              <Alert.Content.Description>{text('handling.text')}</Alert.Content.Description>
            </Alert.Content>
          </Alert>
        </div>
      ) : (
        <>
          <div className="flex flex-col gap-40">
            <fieldset className="grid grid-cols-1 medium-device:grid-cols-2 gap-16 m-0 p-0 border-0 min-w-0">
              <legend className="text-h4-sm desktop:text-h4-md mb-16 p-0">{text('premisesHeading')}</legend>

              <FormField
                label={text('premisesName')}
                help={text('premisesNameHelp')}
                error={errors.premisesName?.message}
                className="col-span-full"
              >
                <Input autoComplete="off" {...register('premisesName')} />
              </FormField>
              <FormField label={text('street')} error={errors.street?.message} required className="col-span-full">
                <Input aria-required autoComplete="off" {...register('street', filled(text('streetRequired')))} />
              </FormField>
              <FormField label={text('postalCode')} error={errors.postalCode?.message} required>
                <Input
                  aria-required
                  inputMode="numeric"
                  autoComplete="off"
                  {...register('postalCode', matching(/^\d{3}\s?\d{2}$/, text('postalCodeInvalid')))}
                />
              </FormField>
              <FormField label={text('city')} error={errors.city?.message} required>
                <Input aria-required autoComplete="off" {...register('city', filled(text('cityRequired')))} />
              </FormField>
              <FormField label={text('municipality')} error={errors.premisesMunicipalityId?.message} required>
                <Select
                  aria-required
                  className="w-full"
                  {...register('premisesMunicipalityId', filled(text('municipalityRequired')))}
                >
                  <Select.Option value="">{text('municipalityPlaceholder')}</Select.Option>
                  {/* The municipalities whose occasions are handled here, by their municipality id. */}
                  {['2281', '2262'].map((id) => (
                    <Select.Option key={id} value={id}>
                      {text(`municipalities.${id}`)}
                    </Select.Option>
                  ))}
                </Select>
              </FormField>
              <FormField
                label={text('phoneNumber')}
                help={text('phoneNumberHelp')}
                error={errors.premisesPhoneNumber?.message}
                required
                className="medium-device:col-start-1"
              >
                <Input
                  aria-required
                  type="tel"
                  autoComplete="off"
                  {...register(
                    'premisesPhoneNumber',
                    matching(PHONE_NUMBER, t('decisions:aot.contact.phoneNumberInvalid'))
                  )}
                />
              </FormField>
              <FormField
                label={text('emailAddress')}
                help={text('emailAddressHelp')}
                error={errors.premisesEmailAddress?.message}
              >
                <Input
                  type="email"
                  autoComplete="off"
                  {...register(
                    'premisesEmailAddress',
                    matching(EMAIL_ADDRESS, t('decisions:aot.contact.emailAddressInvalid'), true)
                  )}
                />
              </FormField>
            </fieldset>

            <div className="flex flex-col gap-24">
              <DateAndTime
                id="catering-occasion-starts"
                legend={text('starts')}
                date={{
                  min: today.format(DATE),
                  ...register('startDate', { validate: fromDay(today, text('dateInvalid')), deps: ['endDate'] }),
                }}
                time={register('startTime', { ...filled(text('timeRequired')), deps: ['endDate'] })}
                dateError={errors.startDate?.message}
                timeError={errors.startTime?.message}
              />
              <DateAndTime
                id="catering-occasion-ends"
                legend={text('ends')}
                help={text('endsHelp')}
                date={{
                  min: form.watch('startDate') || tomorrow.format(DATE),
                  ...register('endDate', {
                    validate: { date: fromDay(tomorrow, text('endDateInvalid')), order: endsAfterStart },
                  }),
                }}
                time={register('endTime', { ...filled(text('timeRequired')), deps: ['endDate'] })}
                dateError={errors.endDate?.message}
                timeError={errors.endTime?.message}
              />

              <FormField label={text('numberOfPersons')} error={errors.numberOfPersons?.message} required>
                <div className="flex items-center gap-12">
                  <Input
                    aria-required
                    aria-describedby="catering-occasion-persons-unit"
                    type="number"
                    inputMode="numeric"
                    min={1}
                    step={1}
                    className="w-[12rem]"
                    {...register('numberOfPersons', matching(/^[1-9]\d{0,5}$/, text('numberOfPersonsInvalid')))}
                  />
                  <span id="catering-occasion-persons-unit">{text('persons')}</span>
                </div>
              </FormField>
            </div>

            <div className="flex flex-col gap-24">
              <FormField
                label={text('fireSafety')}
                help={text('fireSafetyHelp')}
                error={errors.fireSafety?.message}
                required
              >
                <Textarea
                  aria-required
                  className="w-full min-h-72"
                  {...register('fireSafety', filled(text('fireSafetyRequired')))}
                />
              </FormField>
              <FormField label={text('otherInformation')} error={errors.otherInformation?.message}>
                <Textarea className="w-full min-h-72" {...register('otherInformation')} />
              </FormField>
            </div>
          </div>

          <div className="flex flex-col gap-16">
            <h2 className="text-h3-sm desktop:text-h3-md mb-0">{text('attachmentsHeading')}</h2>
            <FormField
              label={text('drawings')}
              help={text('drawingsHelp', { max: MAX_FILE_SIZE_MB })}
              error={errors.files?.message}
              required
            >
              {files.length > 0 ? (
                <FileUpload.List name="files" files={files} className="mb-12">
                  {files.map((file, index) => (
                    <FileUpload.ListItem
                      key={file.id}
                      index={index}
                      file={file}
                      actionsProps={{
                        showRemove: true,
                        onRemove: () => setFiles(form.getValues('files').filter((other) => other.id !== file.id)),
                      }}
                    />
                  ))}
                </FileUpload.List>
              ) : null}
              <FileUpload.Field
                className="inline-block w-full"
                variant="horizontal"
                name="files"
                accept={['application/pdf', 'image/jpeg', 'image/png']}
                maxFileSizeMB={MAX_FILE_SIZE_MB}
                appendFiles={files}
                invalid={!!errors.files}
                onChange={(event) => setFiles(event.target.value)}
                onInvalid={(message) => form.setError('files', { message })}
              />
            </FormField>
          </div>
        </>
      )}

      <div className="flex flex-wrap items-center justify-between gap-16">
        {isReviewing ? (
          <Button type="button" variant="secondary" disabled={notify.isPending} onClick={() => setIsReviewing(false)}>
            {text('edit')}
          </Button>
        ) : (
          back
        )}
        <Button type="submit" loading={notify.isPending} loadingText={text('submitting')}>
          {isReviewing ? text('submit') : text('continue')}
        </Button>
      </div>
    </form>
  );
}
