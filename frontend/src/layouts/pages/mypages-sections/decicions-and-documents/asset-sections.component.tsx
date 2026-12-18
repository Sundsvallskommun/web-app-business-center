'use client';

import { AssetDetailField, AssetDetailSection } from '@data-contracts/backend/data-contracts';
import { Fragment, ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

/**
 * The detail sections of an asset, one block each.
 *
 * Which sections and fields there are, and what they hold, is decided by the backend for the
 * kind of asset, and so are the texts: this only renders them. The one text looked up here is
 * the label of a field that names it in the translations, which a field does when its source
 * has no label for it. A section without a heading or a field without a label is rendered
 * without one.
 *
 * A field may set some of its values apart in groups, each under a sub-heading.
 *
 * The structure is in the markup, for those who do not see it: a section's heading, a field's
 * label and a group's sub-heading are headings of falling level, and several values are a list.
 *
 * A section laid out in COLUMNS puts its fields four to a row on desktop, each column as wide
 * as its content needs and the room left over shared between them; a field marked `wide`
 * takes a row of its own.
 *
 * `renderField` lets the caller render a field itself, as when one can be changed in place. A
 * field it returns nothing for is rendered as usual.
 */
export const Values = ({ values }: Readonly<{ values: string[] }>) => {
  if (values.length === 0) return null;
  if (values.length === 1) return <p className="m-0 break-words [word-break:break-word]">{values[0]}</p>;

  return (
    <ul className="m-0 p-0 list-none flex flex-col gap-4">
      {values.map((value, index) => (
        <li key={`${index}-${value}`} className="break-words [word-break:break-word]">
          {value}
        </li>
      ))}
    </ul>
  );
};

export default function AssetSections({
  sections,
  renderField,
}: Readonly<{
  sections: AssetDetailSection[];
  renderField?: (field: AssetDetailField, label: string) => ReactNode;
}>) {
  const { t } = useTranslation('decisions');

  if (sections.length === 0) return null;

  // The label sent with the field, or else the one the field names in the translations.
  const labelOf = (field: AssetDetailField): string =>
    field.label ?? (field.labelKey ? t(`decisions:asset.details.labels.${field.labelKey}`, { defaultValue: '' }) : '');

  return (
    <div className="flex flex-col gap-32">
      {sections.map((section) => (
        <section
          key={section.id}
          className="flex flex-col gap-16 rounded-12 bg-vattjom-background-100 p-20 desktop:p-24"
          data-cy={`asset-section-${section.id}`}
        >
          {section.heading ? (
            <h2 className="text-h4-sm desktop:text-h4-md mb-0 break-words">{section.heading}</h2>
          ) : null}
          <div
            className={
              section.layout === 'COLUMNS'
                ? 'grid grid-cols-1 medium-device:grid-cols-2 desktop:grid-cols-[repeat(4,auto)] gap-x-24 gap-y-24'
                : 'flex flex-col gap-16'
            }
          >
            {section.fields.map((field, index) => (
              <div
                key={field.label ?? field.labelKey ?? index}
                className={`flex flex-col items-start gap-4 min-w-0${field.wide ? ' col-span-full' : ''}`}
              >
                {renderField?.(field, labelOf(field)) ?? (
                  <>
                    {labelOf(field) ? <h3 className="text-base font-bold m-0">{labelOf(field)}</h3> : null}
                    <Values values={field.values} />
                    {field.groups?.map((group, groupIndex) => (
                      <Fragment key={group.label ?? groupIndex}>
                        {group.label ? <h4 className="text-base font-bold m-0 mt-12">{group.label}</h4> : null}
                        <Values values={group.values} />
                      </Fragment>
                    ))}
                  </>
                )}
              </div>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
