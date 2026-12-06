import type { RegistrationFieldDefinition } from './registration-copy';

const BANGLA_DIGITS = '০১২৩৪৫৬৭৮৯';
const TEL_ALLOWED = new Set('0123456789+-() '.split(''));

/** Convert Bangla numerals (০-৯) to ASCII digits so stored values stay comparable. */
export function toAsciiDigits(value: string): string {
  return value.replace(/[০-৯]/g, (digit) => String(BANGLA_DIGITS.indexOf(digit)));
}

/** Restrict a phone/number input to digits and the usual separators. */
export function sanitizeTelInput(value: string): string {
  return [...toAsciiDigits(value)].filter((char) => TEL_ALLOWED.has(char)).join('');
}

/**
 * Enforce the field's numeric/phone character set while typing so letters can
 * never reach a number field. Extra characters (height marks, commas, range
 * dashes) are declared per-field via `allowChars`.
 */
export function sanitizeFieldValue(
  field: RegistrationFieldDefinition,
  value: string,
): string {
  if (field.type === 'tel') return sanitizeTelInput(value);
  if (field.inputMode === 'numeric') {
    const allowed = new Set((field.allowChars ?? '').split(''));
    return [...toAsciiDigits(value)]
      .filter((char) => (char >= '0' && char <= '9') || allowed.has(char))
      .join('');
  }
  return value;
}

export function fieldInputMode(
  field: RegistrationFieldDefinition,
): 'numeric' | 'tel' | undefined {
  if (field.type === 'tel') return 'tel';
  return field.inputMode;
}
