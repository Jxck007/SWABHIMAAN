export const PHONE_PREFIX = '+91';
export const OTP_LENGTH = 6;

export function localDigits(value: string) {
  return value.replace(/[०-९௦-௯０-９٠-٩۰-۹]/g, c => {
    const n = c.charCodeAt(0);
    const zero = n >= 0xff10 ? 0xff10 : n >= 0x0be6 ? 0x0be6 :
      n >= 0x0966 ? 0x0966 : n >= 0x06f0 ? 0x06f0 : 0x0660;
    return String(n - zero);
  });
}

export function normalizePhone(raw: string): string | null {
  let number = localDigits(raw).replace(/[\s().\u002d\u2010-\u2014]/g, '');
  if (number.startsWith('+91')) number = number.slice(3);
  else if (number.startsWith('0091')) number = number.slice(4);
  else if (number.length === 12 && number.startsWith('91')) number = number.slice(2);
  if (number.length === 11 && number.startsWith('0')) number = number.slice(1);
  return /^[6-9][0-9]{9}$/.test(number) ? PHONE_PREFIX + number : null;
}

export function formatPhoneInput(raw: string): string {
  // Preserve unsupported prefixes and other bad input until the user corrects it.
  const valid = normalizePhone(raw);
  if (!valid) return raw;
  const local = valid.slice(PHONE_PREFIX.length);
  return local.slice(0, 5) + ' ' + local.slice(5);
}

export function normalizeOtp(raw: string): string {
  return localDigits(raw).replace(/[^0-9]/g, '').slice(0, OTP_LENGTH + 1);
}

export function maskPhone(e164: string): string {
  return PHONE_PREFIX + ' ••• ••• ' + e164.slice(-4);
}

type Selection = { start: number; end: number };

function canonicalNationalPhone(raw: string) {
  let value = localDigits(raw).replace(/[^+0-9]/g, '');
  let discardedLeadingDigits = 0;
  if (value.startsWith('+91')) { value = value.slice(3); discardedLeadingDigits = 2; }
  else if (value.startsWith('0091')) { value = value.slice(4); discardedLeadingDigits = 4; }
  else if (value.length === 12 && value.startsWith('91')) { value = value.slice(2); discardedLeadingDigits = 2; }
  else if (value.length === 11 && value.startsWith('0')) { value = value.slice(1); discardedLeadingDigits = 1; }
  // Keep an unsupported country prefix invalid instead of silently converting it.
  if (value.startsWith('+')) value = '+' + value.slice(1).replace(/\+/g, '').slice(0, 13);
  else value = value.replace(/\+/g, '').slice(0, 10);
  return {value, discardedLeadingDigits};
}

export function editNationalPhone(raw: string): string {
  return canonicalNationalPhone(raw).value;
}

/** State holds normalized digits; grouping is a visual aid, including partial entry. */
export function displayNationalPhone(value: string): string {
  return /^[0-9]{6,10}$/.test(value) ? value.slice(0, 5) + ' ' + value.slice(5) : value;
}

function inferredCaret(previous: string, proposed: string, selection?: Selection) {
  if (selection) {
    const {start, end} = selection;
    const inserted = proposed.length - previous.length + end - start;
    if (inserted >= 0 && proposed.startsWith(previous.slice(0, start)) && proposed.endsWith(previous.slice(end))) return start + inserted;
    const removed = previous.length - proposed.length;
    if (start === end && removed > 0) {
      if (start >= removed && proposed === previous.slice(0, start - removed) + previous.slice(start)) return start - removed;
      if (proposed === previous.slice(0, start) + previous.slice(start + removed)) return start;
    }
  }
  let prefix = 0, suffix = 0;
  while (prefix < Math.min(previous.length, proposed.length) && previous[prefix] === proposed[prefix]) prefix++;
  while (suffix < Math.min(previous.length, proposed.length) - prefix &&
    previous[previous.length - 1 - suffix] === proposed[proposed.length - 1 - suffix]) suffix++;
  return proposed.length - suffix;
}

/** Translate a real TextInput edit into canonical digits and a caret in the grouped display. */
export function editPhoneField(previous: string, proposed: string, selection?: Selection, nativeCaret?: number) {
  let caret = nativeCaret ?? inferredCaret(previous, proposed, selection);
  // Deleting the visual separator skips it and removes the intended adjacent digit.
  // An explicit selection of only the separator does not remove a digit.
  if (previous[5] === ' ' && proposed === previous.slice(0, 5) + previous.slice(6) &&
      selection?.start === selection?.end && (selection?.start === 5 || selection?.start === 6)) {
    const index = selection.start === 6 ? 4 : 5;
    proposed = proposed.slice(0, index) + proposed.slice(index + 1);
    caret = index;
  }
  const {value, discardedLeadingDigits} = canonicalNationalPhone(proposed);
  // Once a full number is entered, a single extra insertion must not silently
  // discard the final digit. Replace a selected digit instead.
  if (selection && selection.start === selection.end && /^\d{5} \d{5}$/.test(previous) &&
      proposed.length === previous.length + 1 &&
      proposed.slice(0, selection.start) === previous.slice(0, selection.start) &&
      proposed.slice(selection.start+1) === previous.slice(selection.start) &&
      (localDigits(proposed).match(/[0-9]/g) ?? []).length - discardedLeadingDigits > 10) {
    return {value:editNationalPhone(previous),display:previous,selection};
  }
  const prefix = localDigits(proposed.slice(0, Math.max(0, caret)));
  const digits = (prefix.match(/[0-9]/g) ?? []).length;
  const offset = Math.max(0, Math.min(value.length, digits - discardedLeadingDigits + (value.startsWith('+') && prefix.includes('+') ? 1 : 0)));
  const display = displayNationalPhone(value);
  const position = offset + (display.includes(' ') && offset > 5 ? 1 : 0);
  return {value, display, selection: {start:position,end:position}};
}

export function editOtp(previous: string, raw: string, selection?: {start: number; end: number}): string {
  const next = localDigits(raw).replace(/[^0-9 ]/g, '');
  if (!next) return '';
  // Normalize pasted/autofilled codes, including local digits and separators.
  // Keep one overflow digit so a seven-digit paste cannot silently become valid.
  const normalized = normalizeOtp(raw);
  if (!previous || /^[0-9]{6,}$/.test(next)) return normalized;
  if (normalized.length >= OTP_LENGTH && next.length > OTP_LENGTH) return normalized;
  if (next.length === previous.length - 1) {
    const preferred = selection && (selection.start < selection.end ? selection.start : selection.start - 1);
    const fits = (index: number) => index >= 0 && previous.slice(0, index) + previous.slice(index + 1) === next;
    for (const i of preferred === undefined ? [] : [preferred]) {
      if (fits(i)) return (previous.slice(0, i) + ' ' + previous.slice(i + 1)).trimEnd();
    }
    for (let i = 0; i < previous.length; i++) if (fits(i)) return (previous.slice(0, i) + ' ' + previous.slice(i + 1)).trimEnd();
  }
  if (next.length === previous.length + 1) {
    const preferred = selection?.start;
    const positions = [...(preferred === undefined ? [] : [preferred]), ...Array.from({length: next.length}, (_, i) => i)];
    for (const i of positions) {
      if (previous[i] === ' ' && next.slice(0, i) + next.slice(i + 1) === previous)
        return previous.slice(0, i) + next[i] + previous.slice(i + 1);
    }
  }
  return next.slice(0, OTP_LENGTH + 1);
}

export const completeOtp = (value: string) => /^[0-9]{6}$/.test(value);

/** True when the last digit was just typed, or a whole new code was pasted or autofilled.
 * Correcting one digit of a full code does not count, so a half-made fix is never submitted. */
export function enteredWholeCode(before: string, after: string) {
  if (!completeOtp(after)) return false;
  return before.length < after.length || [...after].filter((digit, i) => digit !== before[i]).length > 1;
}
