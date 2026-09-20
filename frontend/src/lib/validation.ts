// Shared field validation.
//
// Before this module every form invented its own rules. Some checked a field on
// submit, some relied on the browser's `required` attribute, some did nothing at
// all — so the same value could be accepted on one page and rejected on another,
// and several fields that the database or Stripe genuinely needs could be saved
// blank or, worse, silently coerced: a funding goal that failed to parse became
// $0, and a campaign duration that failed to parse became 30 days.
//
// The browser's own `required` check does still run, and it blocks submission
// before the handler fires, so these rules are a second layer rather than a
// replacement. They exist because the native layer stops well short of what this
// app needs: `type="email"` accepts "name@gmail" with no TLD, there is no native
// rule for a URL's scheme, a numeric range with a business meaning, at-least-one
// selected in a list, an 18+ date of birth, or a field that is only mandatory
// when another field has a particular value.
//
// A form declares what each field must satisfy, calls `validateFields`, and
// renders the returned messages next to the inputs. Nothing is saved while that
// object is non-empty.

/** Returns an error message, or null when the value is acceptable. */
export type Validator = (value: unknown) => string | null;

/** field name -> message. Empty means the form is valid. */
export type FieldErrors = Record<string, string>;

const asString = (v: unknown): string => (v == null ? "" : String(v));
const isBlank = (v: unknown): boolean => asString(v).trim().length === 0;

// ─── Core validators ─────────────────────────────────────────────────────────

/** The field must be filled in. Pair with a `*` on the label. */
export function required(label: string): Validator {
  return (v) => (isBlank(v) ? `${label} is required.` : null);
}

/** At least one option chosen, for multi-selects and checkbox groups. */
export function requiredList(label: string, min = 1): Validator {
  return (v) => {
    const n = Array.isArray(v) ? v.length : 0;
    if (n < min) {
      return min === 1
        ? `Select at least one ${label.toLowerCase()}.`
        : `Select at least ${min} ${label.toLowerCase()}.`;
    }
    return null;
  };
}

export function minLength(label: string, min: number): Validator {
  return (v) => {
    const s = asString(v).trim();
    if (!s) return null; // emptiness is `required`'s job, not this one's
    return s.length < min ? `${label} must be at least ${min} characters.` : null;
  };
}

export function maxLength(label: string, max: number): Validator {
  return (v) => {
    const s = asString(v).trim();
    return s.length > max ? `${label} must be ${max} characters or fewer.` : null;
  };
}

/**
 * Email format.
 *
 * Deliberately not RFC 5322 — a permissive shape check catches the typo the user
 * actually made ("name@gmail" with no TLD, a stray space) without rejecting the
 * unusual-but-legal addresses a stricter pattern would.
 */
export function email(label = "Email"): Validator {
  return (v) => {
    const s = asString(v).trim();
    if (!s) return null;
    if (/\s/.test(s)) return `${label} must not contain spaces.`;
    return /^[^@]+@[^@.]+(\.[^@.]+)+$/.test(s) ? null : `Enter a valid ${label.toLowerCase()}.`;
  };
}

/** An http(s) URL. Rejects other schemes so a link cannot become javascript:. */
export function url(label: string): Validator {
  return (v) => {
    const s = asString(v).trim();
    if (!s) return null;
    let parsed: URL;
    try {
      parsed = new URL(s);
    } catch {
      return `${label} must be a full URL, including https://`;
    }
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return `${label} must start with http:// or https://`;
    }
    if (!parsed.hostname.includes(".")) return `${label} does not look like a real address.`;
    return null;
  };
}

/**
 * International phone number in the digits-only form this backend stores.
 *
 * The country code is prepended by the form, so what arrives here is the
 * subscriber number. E.164 allows 15 digits in total.
 */
export function phone(label = "Phone number"): Validator {
  return (v) => {
    const s = asString(v).replace(/[\s\-()]/g, "");
    if (!s) return null;
    if (!/^\+?\d+$/.test(s)) return `${label} must contain digits only.`;
    const digits = s.replace(/^\+/, "");
    if (digits.length < 6) return `${label} is too short.`;
    if (digits.length > 15) return `${label} is too long.`;
    return null;
  };
}

/** A whole number within an inclusive range. */
export function integerBetween(label: string, min: number, max: number): Validator {
  return (v) => {
    const s = asString(v).trim();
    if (!s) return null;
    if (!/^-?\d+$/.test(s)) return `${label} must be a whole number.`;
    const n = Number(s);
    if (n < min || n > max) return `${label} must be between ${min} and ${max}.`;
    return null;
  };
}

/** A decimal amount within an inclusive range. */
export function numberBetween(
  label: string,
  min: number,
  max: number,
  format: (n: number) => string = (n) => String(n)
): Validator {
  return (v) => {
    const s = asString(v).trim();
    if (!s) return null;
    const n = Number(s);
    if (!Number.isFinite(n)) return `${label} must be a number.`;
    if (n < min) return `${label} must be at least ${format(min)}.`;
    if (n > max) return `${label} must be ${format(max)} or less.`;
    return null;
  };
}

/** Money with at most two decimal places, so Stripe's integer cents are exact. */
export function moneyPrecision(label: string): Validator {
  return (v) => {
    const s = asString(v).trim();
    if (!s) return null;
    return /^\d+(\.\d{1,2})?$/.test(s)
      ? null
      : `${label} can have at most two decimal places.`;
  };
}

/**
 * A date of birth that is real, past, and old enough to hold an account.
 *
 * The Terms require 18+ to publish a profile, receive campaign funds or
 * contribute, so a profile claiming otherwise should not be saveable.
 */
export function dateOfBirth(label = "Date of birth", minAge = 18): Validator {
  return (v) => {
    const s = asString(v).trim();
    if (!s) return null;
    const d = new Date(s);
    if (Number.isNaN(d.getTime())) return `Enter a valid ${label.toLowerCase()}.`;

    const today = new Date();
    if (d > today) return `${label} cannot be in the future.`;
    if (d.getFullYear() < 1900) return `Enter a valid ${label.toLowerCase()}.`;

    let age = today.getFullYear() - d.getFullYear();
    const m = today.getMonth() - d.getMonth();
    if (m < 0 || (m === 0 && today.getDate() < d.getDate())) age--;
    if (age < minAge) return `You must be at least ${minAge} to use this platform.`;
    return null;
  };
}

// ─── Runner ──────────────────────────────────────────────────────────────────

/**
 * Apply a rule set to a set of values.
 *
 * Only the first failing rule per field is reported — showing a reader four
 * complaints about one box at once is noise, and they can only fix one at a time.
 */
export function validateFields(
  rules: Record<string, Validator[]>,
  values: Record<string, unknown>
): FieldErrors {
  const errors: FieldErrors = {};
  for (const [field, validators] of Object.entries(rules)) {
    for (const validate of validators) {
      const message = validate(values[field]);
      if (message) {
        errors[field] = message;
        break;
      }
    }
  }
  return errors;
}

/** Message for the summary banner, so the reader knows why the button did nothing. */
export function summariseErrors(errors: FieldErrors): string {
  const n = Object.keys(errors).length;
  if (n === 0) return "";
  return n === 1
    ? Object.values(errors)[0]
    : `Please correct the ${n} highlighted fields below.`;
}

// ─── Live validation ─────────────────────────────────────────────────────────
//
// Validating only on submit means someone can type a whole phone number made of
// letters and hear nothing about it until they press the button. Validating on
// every keystroke from the first character is the opposite problem: "Email
// address is required" the instant they focus an empty box, and "Enter a valid
// email" while they are still halfway through typing one.
//
// The convention that works, and what this supports: stay quiet until the field
// has been left once (blurred), then keep it live. After that first blur the
// reader is corrected as they type and sees the message disappear the moment it
// is right, which is the reassuring half of the behaviour.

/** Run one field's rules. Returns the first failure, or null. */
export function validateOne(validators: Validator[], value: unknown): string | null {
  for (const validate of validators) {
    const message = validate(value);
    if (message) return message;
  }
  return null;
}

/**
 * Keep only the characters a field can legitimately contain.
 *
 * Used where the format is strict enough that a wrong character is never
 * meaningful — a phone number cannot contain letters, so silently refusing them
 * is kinder than accepting the input and rejecting it later. `digits` also
 * strips the spaces, dashes and brackets people paste from a contacts app.
 */
export const sanitisers = {
  digits: (raw: string) => raw.replace(/\D/g, ""),
} as const;
