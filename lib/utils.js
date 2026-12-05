export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export const APP_TIMEZONE = process.env.APP_TIMEZONE || 'Asia/Jakarta';

const partsFormatter = new Intl.DateTimeFormat('en-GB', {
  timeZone: APP_TIMEZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
});

function dateParts(date) {
  const parts = partsFormatter.formatToParts(date);
  return Object.fromEntries(parts.map((part) => [part.type, part.value]));
}

export function nowLocal(date = new Date()) {
  const p = dateParts(date);
  return `${p.year}-${p.month}-${p.day} ${p.hour}:${p.minute}:${p.second}`;
}

export function todayLocal(date = new Date()) {
  return nowLocal(date).slice(0, 10);
}

export function currentMonthLocal(date = new Date()) {
  return nowLocal(date).slice(0, 7);
}

export function addHours(hours, date = new Date()) {
  return nowLocal(new Date(date.getTime() + Number(hours) * 3600000));
}

export function isMonth(value) {
  return typeof value === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(value);
}

export function assertMonth(value, field = 'Bulan') {
  if (!isMonth(value)) throw new HttpError(400, `${field} harus berformat YYYY-MM.`);
  return value;
}

export function isDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function assertDate(value, field = 'Tanggal') {
  if (!isDate(value)) throw new HttpError(400, `${field} tidak valid.`);
  return value;
}

export function cleanString(value, field, { min = 1, max = 255, optional = false } = {}) {
  const text = value == null ? '' : String(value).trim();
  if (!text) {
    if (optional) return '';
    throw new HttpError(400, `${field} wajib diisi.`);
  }
  if (text.length < min) throw new HttpError(400, `${field} minimal ${min} karakter.`);
  if (text.length > max) throw new HttpError(400, `${field} maksimal ${max} karakter.`);
  return text;
}

export function intValue(value, field, { min = 0, max = Number.MAX_SAFE_INTEGER, fallback = null } = {}) {
  if ((value === undefined || value === null || value === '') && fallback !== null) return fallback;
  const number = Number(value);
  if (!Number.isSafeInteger(number)) throw new HttpError(400, `${field} harus berupa angka bulat.`);
  if (number < min || number > max) throw new HttpError(400, `${field} harus antara ${min} dan ${max}.`);
  return number;
}

export function numValue(value, field, { min = 0, max = Number.MAX_SAFE_INTEGER, fallback = null } = {}) {
  if ((value === undefined || value === null || value === '') && fallback !== null) return fallback;
  const number = Number(value);
  if (!Number.isFinite(number)) throw new HttpError(400, `${field} harus berupa angka.`);
  if (number < min || number > max) throw new HttpError(400, `${field} harus antara ${min} dan ${max}.`);
  return number;
}

export function parseId(value, field = 'ID') {
  return intValue(value, field, { min: 1, max: 999999999 });
}

export function normalizePhone(value) {
  const digits = String(value || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('0')) return `62${digits.slice(1)}`;
  if (digits.startsWith('62')) return digits;
  if (digits.startsWith('8')) return `62${digits}`;
  return digits;
}

export function validPhone(value) {
  const digits = String(value || '').replace(/\D/g, '');
  return digits.length >= 8 && digits.length <= 15;
}

export function roundMoney(number) {
  return Math.round(Number(number) || 0);
}

export function roundQty(number) {
  return Math.round((Number(number) || 0) * 100) / 100;
}

export function pad2(value) {
  return String(value).padStart(2, '0');
}

export function shiftMonth(month, delta) {
  const [year, number] = month.split('-').map(Number);
  const date = new Date(Date.UTC(year, number - 1 + delta, 1));
  return `${date.getUTCFullYear()}-${pad2(date.getUTCMonth() + 1)}`;
}

export const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
export const MONTH_LONG = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];

export function monthLabel(month, short = true) {
  const [, number] = month.split('-').map(Number);
  return `${short ? MONTH_SHORT[number - 1] : MONTH_LONG[number - 1]} ${month.slice(0, 4)}`;
}

export function lastMonths(anchor, count = 6) {
  const months = [];
  for (let i = count - 1; i >= 0; i -= 1) {
    const month = shiftMonth(anchor, -i);
    months.push({ month, label: monthLabel(month, true) });
  }
  return months;
}

export function escapeCsv(value) {
  const text = String(value == null ? '' : value).replace(/"/g, '""');
  return `"${text}"`;
}
