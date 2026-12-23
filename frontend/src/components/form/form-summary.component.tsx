import { ReactNode } from 'react';

/**
 * What has been filled in, to read through before it is sent: each answer under the name of its
 * field. An answer that was left empty is not shown.
 */
export const FormSummary = ({ rows }: Readonly<{ rows: { label: string; value: ReactNode }[] }>) => (
  <dl className="m-0 flex flex-col gap-16">
    {rows
      .filter(({ value }) => !!value)
      .map(({ label, value }) => (
        <div key={label}>
          <dt className="font-bold">{label}</dt>
          <dd className="m-0 whitespace-pre-line break-words">{value}</dd>
        </div>
      ))}
  </dl>
);
