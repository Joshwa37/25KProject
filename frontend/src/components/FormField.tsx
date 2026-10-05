// Shared label and error presentation for form fields.
//
// Asterisks used to be typed into the label text by hand ("Campaign Title *"),
// which meant four fields across the app advertised themselves as mandatory and
// the other fifty-odd said nothing — including fields the database rejects when
// blank. Worse, a literal "*" in the label string is read aloud as "asterisk" by
// a screen reader and carries no meaning.
//
// FieldLabel renders the marker from a boolean instead, so "is this required" is
// a property of the field rather than a typo waiting to happen, and screen
// readers get "(required)" from the `required` attribute on the input itself
// rather than a stray character.

interface FieldLabelProps {
  children: React.ReactNode;
  required?: boolean;
  /** Ties the label to its input; also used to build the error element's id. */
  htmlFor?: string;
  className?: string;
}

export function FieldLabel({
  children,
  required = false,
  htmlFor,
  className = "font-label-caps text-label-caps text-on-surface-variant block",
}: FieldLabelProps) {
  return (
    <label htmlFor={htmlFor} className={className}>
      {children}
      {required && (
        <span className="text-red-500 font-bold ml-1 inline-block" aria-hidden="true">
          *
        </span>
      )}
    </label>
  );
}

/** Id convention shared by the input's aria-describedby and the message element. */
export function errorId(field: string): string {
  return `${field}-error`;
}

interface FieldErrorProps {
  /** Field name, so the id matches the input's aria-describedby. */
  name: string;
  message?: string;
}

export function FieldError({ name, message }: FieldErrorProps) {
  if (!message) return null;
  return (
    <p id={errorId(name)} role="alert" className="text-xs text-error mt-1 flex items-center gap-1">
      <span className="material-symbols-outlined text-[13px]" aria-hidden="true">
        error
      </span>
      {message}
    </p>
  );
}

/**
 * Props to spread onto an input so assistive tech and the styling agree with the
 * validation state. Keeps every call site from repeating the same three lines.
 */
export function fieldStateProps(name: string, message?: string) {
  return {
    "aria-invalid": message ? true : undefined,
    "aria-describedby": message ? errorId(name) : undefined,
  };
}

/** Appended to an input's className to make an invalid field visibly wrong. */
export function invalidRing(message?: string): string {
  return message ? " border-error focus:border-error focus:ring-error" : "";
}

/**
 * The legend every form with mandatory fields should carry, so the asterisk is
 * explained once rather than assumed.
 */
export function RequiredLegend({ className = "" }: { className?: string }) {
  return (
    <p className={`text-xs text-on-surface-variant/60 ${className}`}>
      Fields marked <span className="text-red-500 font-bold">*</span> are required.
    </p>
  );
}
