// תאריכים: עבודה עם מחרוזות בפורמט YYYY-MM-DD, חישוב תאריך עברי אוטומטי מהדפדפן

const pad = n => String(n).padStart(2, '0');

export function toKey(d) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
export function fromKey(k) {
  const [y, m, d] = k.split('-').map(Number);
  return new Date(y, m - 1, d, 12, 0, 0);
}
export function todayKey() { return toKey(new Date()); }
export function addDays(k, n) {
  const d = fromKey(k); d.setDate(d.getDate() + n); return toKey(d);
}
export function diffDays(a, b) { // b - a בימים
  const [y1, m1, d1] = a.split('-').map(Number);
  const [y2, m2, d2] = b.split('-').map(Number);
  return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86400000);
}
export function dayOfWeek(k) { return fromKey(k).getDay(); } // 0=ראשון ... 6=שבת
export function isShabbat(k) { return dayOfWeek(k) === 6; }
export function minKey(a, b) { return a < b ? a : b; }
export function maxKey(a, b) { return a > b ? a : b; }

export function gregStr(k) {
  const [y, m, d] = k.split('-').map(Number);
  return `${d}.${m}.${y}`;
}
export const WEEKDAYS = ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שבת'];
export const GREG_MONTHS = ['ינואר', 'פברואר', 'מרץ', 'אפריל', 'מאי', 'יוני', 'יולי', 'אוגוסט', 'ספטמבר', 'אוקטובר', 'נובמבר', 'דצמבר'];

// ---------- תאריך עברי ----------
const MONTH_HE = {
  'Tishri': 'תשרי', 'Heshvan': 'חשוון', 'Kislev': 'כסלו', 'Tevet': 'טבת', 'Shevat': 'שבט',
  'Adar': 'אדר', 'Adar I': 'אדר א׳', 'Adar II': 'אדר ב׳', 'Nisan': 'ניסן', 'Iyar': 'אייר',
  'Sivan': 'סיוון', 'Tamuz': 'תמוז', 'Av': 'אב', 'Elul': 'אלול'
};
// סדר החודשים לבחירה בטופס (בשנה מעוברת יש אדר א׳ ואדר ב׳)
export const HEB_MONTH_ORDER = ['Tishri', 'Heshvan', 'Kislev', 'Tevet', 'Shevat', 'Adar', 'Adar I', 'Adar II', 'Nisan', 'Iyar', 'Sivan', 'Tamuz', 'Av', 'Elul'];
export const hebMonthName = m => MONTH_HE[m] || m;

const fmt = new Intl.DateTimeFormat('en-u-ca-hebrew', { day: 'numeric', month: 'long', year: 'numeric' });
const cache = new Map();

export function hebParts(k) {
  if (cache.has(k)) return cache.get(k);
  const parts = fmt.formatToParts(fromKey(k));
  const get = t => (parts.find(p => p.type === t) || {}).value;
  const r = { day: Number(get('day')), month: get('month'), year: Number(get('year')) };
  cache.set(k, r);
  return r;
}

const ONES = ['', 'א', 'ב', 'ג', 'ד', 'ה', 'ו', 'ז', 'ח', 'ט'];
const TENS = ['', 'י', 'כ', 'ל', 'מ', 'נ', 'ס', 'ע', 'פ', 'צ'];
const HUNDREDS = ['', 'ק', 'ר', 'ש', 'ת', 'תק', 'תר', 'תש', 'תת', 'תתק'];

export function gematria(n) {
  let s = HUNDREDS[Math.floor(n / 100)];
  let rest = n % 100;
  if (rest === 15) s += 'טו';
  else if (rest === 16) s += 'טז';
  else s += TENS[Math.floor(rest / 10)] + ONES[rest % 10];
  if (s.length === 1) return s + '׳';
  return s.slice(0, -1) + '״' + s.slice(-1);
}

export function hebDayStr(k) {
  const p = hebParts(k);
  return `${gematria(p.day)} ב${hebMonthName(p.month)}`;
}
export function hebFullStr(k) {
  const p = hebParts(k);
  return `${gematria(p.day)} ב${hebMonthName(p.month)} ${gematria(p.year % 1000)}`;
}
// "30.12.2026 · כ׳ בטבת"
export function dualStr(k) { return `${gregStr(k)} · ${hebDayStr(k)}`; }
export function dualLong(k) { return `יום ${WEEKDAYS[dayOfWeek(k)]}, ${dualStr(k)}`; }

// המרה מתאריך עברי ללועזי: סורקים את הימים בטווח רחב ומחפשים התאמה
export function hebToGreg(day, month, year) {
  let k = '2026-01-01';
  for (let i = 0; i < 365 * 6; i++) {
    const p = hebParts(k);
    if (p.year === year && p.month === month && p.day === day) return k;
    k = addDays(k, 1);
  }
  return null;
}
export function hebMonthsOfYear(year) {
  // אילו חודשים קיימים בשנה העברית הזו
  const set = new Set();
  let k = hebToGreg(1, 'Tishri', year);
  if (!k) return [];
  for (let i = 0; i < 390; i++) {
    const p = hebParts(k);
    if (p.year !== year) break;
    set.add(p.month);
    k = addDays(k, 1);
  }
  return HEB_MONTH_ORDER.filter(m => set.has(m));
}
