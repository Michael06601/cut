const LB = 0.45359237;
export const kgToLb = (kg: number) => kg / LB;
export const lbToKg = (lb: number) => lb * LB;
export const kmToMi = (km: number) => km / 1.609344;
export const cmToFtIn = (cm: number) => {
  const total = Math.round(cm / 2.54);
  return { ft: Math.floor(total / 12), inch: total % 12 };
};
export const ftInToCm = (ft: number, inch: number) => (ft * 12 + inch) * 2.54;
export type Units = 'metric' | 'imperial';
export const showWeight = (kg: number, u: Units, dp = 1) =>
  u === 'metric' ? `${+kg.toFixed(dp)} kg` : `${+kgToLb(kg).toFixed(dp)} lb`;

export function parseNum(s: string): number {
  let t = s.trim().replace(/\s/g, '');
  if (/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(t)) t = t.replace(/,/g, '');
  else t = t.replace(',', '.');
  return /^\d*\.?\d+$|^\d+\.$/.test(t) ? parseFloat(t) : NaN;
}

const pad = (n: number) => String(n).padStart(2, '0');
export const whole = (n: number) => Math.round(n).toLocaleString('en');

/** Local calendar day, not UTC. */
export const dayKey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const dayDate = (k: string) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d, 12); };
export const addDays = (k: string, n: number) => { const d = dayDate(k); d.setDate(d.getDate() + n); return dayKey(d); };
export const weekStart = (k: string) => addDays(k, -((dayDate(k).getDay() + 6) % 7));
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export function dayLabel(k: string, today = dayKey()) {
  if (k === today) return 'Today';
  if (k === addDays(today, -1)) return 'Yesterday';
  if (k === addDays(today, 1)) return 'Tomorrow';
  const d = dayDate(k);
  return `${DAYS[d.getDay()].slice(0, 3)} ${d.getDate()} ${MONTHS[d.getMonth()]}`;
}
export const weekday = (k: string) => DAYS[dayDate(k).getDay()];
export function money(n: number, currency: string) {
  // Kobo are not used in practice, so naira are always whole.
  const whole = currency === '₦' || Math.abs(n) >= 100;
  const v = whole ? Math.round(n) : Math.round(n * 100) / 100;
  const s = (Number.isInteger(v) ? String(Math.abs(v)) : Math.abs(v).toFixed(2)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return `${v < 0 ? '-' : ''}${currency}${s}`;
}
