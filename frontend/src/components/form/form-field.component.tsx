import { FormControl, FormErrorMessage, FormHelperText, FormLabel } from '@sk-web-gui/react';
import { ReactNode } from 'react';

/**
 * One field of a form: its label, a help text, the input given as `children`, and the error.
 *
 * A required field has the asterisk on its label. The input is given `aria-required` by the
 * caller and never the `required` attribute: an input with that attribute is drawn as invalid
 * for as long as it is empty, also before anyone has touched it. That it is filled in is checked
 * by the form.
 */
export const FormField = ({
  label,
  help,
  error,
  required = false,
  className = '',
  children,
}: Readonly<{
  label: string;
  help?: string;
  error?: string;
  required?: boolean;
  className?: string;
  children: ReactNode;
}>) => (
  <FormControl className={`w-full ${className}`.trim()} invalid={!!error}>
    <FormLabel>
      {label}
      {required ? (
        <span className="sk-form-required-indicator" aria-hidden="true">
          *
        </span>
      ) : null}
    </FormLabel>
    {help ? <FormHelperText className="mb-8">{help}</FormHelperText> : null}
    {children}
    {error ? <FormErrorMessage className="text-error">{error}</FormErrorMessage> : null}
  </FormControl>
);
