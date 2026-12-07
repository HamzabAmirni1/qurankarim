const ARABIC_INDIC_MAP = {
  '٠': '0',
  '١': '1',
  '٢': '2',
  '٣': '3',
  '٤': '4',
  '٥': '5',
  '٦': '6',
  '٧': '7',
  '٨': '8',
  '٩': '9',
  '۰': '0',
  '۱': '1',
  '۲': '2',
  '۳': '3',
  '۴': '4',
  '۵': '5',
  '۶': '6',
  '۷': '7',
  '۸': '8',
  '۹': '9',
};

/** Converts Arabic-Indic digits to standard Western/Latin digits (0-9). */
export function toLatinDigits(value) {
  if (value === null || value === undefined) return '';
  return String(value).replace(/[٠-٩۰-۹]/g, (ch) => ARABIC_INDIC_MAP[ch] ?? ch);
}

/** Formats a Date into Arabic with Western digits (e.g., 7 ديسمبر 2026). */
export function formatArabicDate(dateInput = new Date(), options) {
  try {
    const dt = dateInput instanceof Date ? dateInput : new Date(dateInput);
    return toLatinDigits(dt.toLocaleDateString('ar-MA', options));
  } catch {
    return '';
  }
}

/** Formats a Date's time into Arabic with Western digits (e.g., 18:30). */
export function formatArabicTime(dateInput = new Date(), options = { hour: '2-digit', minute: '2-digit' }) {
  try {
    const dt = dateInput instanceof Date ? dateInput : new Date(dateInput);
    return toLatinDigits(dt.toLocaleTimeString('ar-MA', options));
  } catch {
    return '';
  }
}

/** Formats a Date into Islamic Hijri calendar with Western digits (e.g., 28 جمادى الآخرة 1448 هـ). */
export function formatHijriDate(dateInput = new Date(), options = { day: 'numeric', month: 'long', year: 'numeric' }) {
  const dt = dateInput instanceof Date ? dateInput : new Date(dateInput);
  try {
    return toLatinDigits(new Intl.DateTimeFormat('ar-SA-u-ca-islamic-nu-latn', options).format(dt));
  } catch {
    try {
      return toLatinDigits(new Intl.DateTimeFormat('ar-SA-u-ca-islamic', options).format(dt));
    } catch {
      return '';
    }
  }
}
