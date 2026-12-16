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

export function editNationalPhone(raw: string): string {
  let value = localDigits(raw).replace(/[^+0-9]/g, '');
  if (value.startsWith('+91')) value = value.slice(3);
  else if (value.startsWith('0091')) value = value.slice(4);
  else if (value.length === 12 && value.startsWith('91')) value = value.slice(2);
  else if (value.length === 11 && value.startsWith('0')) value = value.slice(1);
  // Let the user correct an unsupported country prefix; never validate it as Indian.
  if (value.startsWith('+')) return '+' + value.slice(1).replace(/\+/g, '').slice(0, 13);
  return value.replace(/\+/g, '').slice(0, 10);
}

export function editOtp(previous: string, raw: string, selection?: {start: number; end: number}): string {
  const next = localDigits(raw).replace(/[^0-9 ]/g, '');
  if (!next) return '';
  if (/^[0-9]{6}$/.test(next) || !previous) return next.slice(0, OTP_LENGTH);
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
  return next.slice(0, OTP_LENGTH);
}

export const completeOtp = (value: string) => /^[0-9]{6}$/.test(value);
