'use client';

import { AotResponsiblePerson, AotResponsibleStaff } from '@data-contracts/backend/data-contracts';
import { Button, Icon } from '@sk-web-gui/react';
import dayjs from 'dayjs';
import 'dayjs/locale/sv';
import { Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';

export const nameOf = (person: AotResponsiblePerson) => [person.firstName, person.lastName].filter(Boolean).join(' ');

// When the person was added: the moment when the document has it, otherwise the day.
const addedText = ({ addedAt, fromDate }: AotResponsiblePerson) => {
  if (addedAt && dayjs(addedAt).isValid()) return dayjs(addedAt).locale('sv').format('D MMMM YYYY, HH.mm');
  if (fromDate && dayjs(fromDate).isValid()) return dayjs(fromDate).locale('sv').format('D MMMM YYYY');
  return undefined;
};

/**
 * The persons responsible for the serving of an alcohol permit, or for the sales of a farm sales
 * permit: the name and the date of birth of each, and when the person was added. Shown the same
 * way on the document and where the persons are changed.
 *
 * With `onRemove` each person is a card of its own with a button to remove it, except the last
 * person left, who cannot be removed.
 */
export default function AotStaffPersons({
  staff,
  onRemove,
  removing = false,
}: Readonly<{
  staff: AotResponsibleStaff;
  onRemove?: (person: AotResponsiblePerson) => void;
  removing?: boolean;
}>) {
  const { t } = useTranslation('decisions');

  if (staff.persons.length === 0) {
    return (
      <p className="m-0 italic" data-cy="responsible-staff-empty">
        {t(`decisions:aot.responsibleStaff.${staff.role}.empty`)}
      </p>
    );
  }

  return (
    <ul className={`m-0 p-0 list-none flex flex-col ${onRemove ? 'gap-12' : 'gap-16'}`}>
      {staff.persons.map((person) => {
        const added = addedText(person);

        return (
          <li
            key={`${nameOf(person)} ${person.dateOfBirth}`}
            className={`flex flex-wrap items-center justify-between gap-x-24 gap-y-8${
              onRemove ? ' rounded-12 bg-vattjom-background-100 px-16 py-12 desktop:px-24 desktop:py-16' : ''
            }`}
            data-cy="responsible-staff-person"
          >
            <div className="flex flex-col gap-4 min-w-0 desktop:flex-row desktop:items-baseline desktop:gap-16">
              <span className="break-words [word-break:break-word]">
                {[nameOf(person), person.dateOfBirth].filter(Boolean).join(', ')}
              </span>
              {added ? (
                <span className="text-small text-dark-secondary">
                  {t('decisions:aot.responsibleStaff.addedOn', { date: added })}
                </span>
              ) : null}
            </div>
            {onRemove && staff.persons.length > 1 ? (
              <Button
                size="sm"
                variant="tertiary"
                leftIcon={<Icon icon={<Trash2 />} />}
                onClick={() => onRemove(person)}
                disabled={removing}
                aria-label={t('decisions:aot.responsibleStaff.removeNamed', { name: nameOf(person) })}
                data-cy="responsible-staff-remove"
              >
                {t('decisions:aot.responsibleStaff.remove')}
              </Button>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}

export const AotStaffSection = ({ staff }: Readonly<{ staff: AotResponsibleStaff }>) => {
  const { t } = useTranslation('decisions');

  return (
    <section
      className="flex flex-col gap-16 rounded-12 bg-vattjom-background-100 p-16 desktop:p-24"
      data-cy="asset-section-responsibleStaff"
    >
      <h2 className="text-h4-sm desktop:text-h4-md mb-0 break-words">
        {t(`decisions:aot.responsibleStaff.${staff.role}.title`)}
      </h2>
      <AotStaffPersons staff={staff} />
    </section>
  );
};
