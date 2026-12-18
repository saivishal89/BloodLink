/**
 * Strips control characters, trims whitespace, and bounds text length
 * to prevent oversized or malformed UI/API payloads.
 */
export function sanitizeText(value, maxLength = 200) {
  if (typeof value !== 'string') return '';
  return value.replace(/[\u0000-\u001F\u007F]/g, ' ').trim().slice(0, maxLength);
}

/**
 * Normalizes phone number strings to safe ASCII digits and spacing.
 */
export function sanitizePhone(value) {
  if (typeof value !== 'string') return '';
  return value.replace(/[^0-9+\-\s()]/g, '').trim().slice(0, 24);
}
