export const STATUS = {
  baru: { label: 'Baru', badge: 'badge-amber', dot: 'amber' },
  proses: { label: 'Diproses', badge: 'badge-blue', dot: 'blue' },
  siap: { label: 'Siap Diambil', badge: 'badge-teal', dot: 'teal' },
  selesai: { label: 'Selesai', badge: 'badge-green', dot: 'green' },
  batal: { label: 'Dibatalkan', badge: 'badge-red', dot: 'red' },
};

export const PAYMENT_STATUS = {
  lunas: { label: 'Lunas', badge: 'badge-green' },
  sebagian: { label: 'Sebagian', badge: 'badge-amber' },
  belum: { label: 'Belum Bayar', badge: 'badge-red' },
};

export const EXPENSE_CATEGORIES = [
  'Bahan & Sabun',
  'Listrik & Air',
  'Sewa Tempat',
  'Transportasi',
  'Peralatan',
  'Marketing',
  'Perawatan',
  'Lainnya',
];

export function fmtNumber(value, maxFraction = 2) {
  return new Intl.NumberFormat('id-ID', { maximumFractionDigits: maxFraction }).format(Number(value) || 0);
}

export function fmtRp(value) {
  return `Rp ${fmtNumber(Math.round(Number(value) || 0), 0)}`;
}

export function fmtQty(value) {
  return fmtNumber(value, 2);
}

export function fmtWeight(value) {
  return `${fmtNumber(value, 2)} kg`;
}

function parseDateValue(value) {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(String(value).replace(' ', 'T'));
  return Number.isNaN(date.getTime()) ? null : date;
}

export function fmtDate(value, style = 'short') {
  const date = parseDateValue(value);
  if (!date) return '—';
  return date.toLocaleDateString('id-ID', style === 'long'
    ? { day: 'numeric', month: 'long', year: 'numeric' }
    : { day: 'numeric', month: 'short', year: 'numeric' });
}

export function fmtDateTime(value) {
  const date = parseDateValue(value);
  if (!date) return '—';
  return `${date.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })}, ${date.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}`;
}

export function fmtTime(value) {
  const date = parseDateValue(value);
  if (!date) return '—';
  return date.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
}

export function fmtMonth(month) {
  if (!/^\d{4}-\d{2}$/.test(String(month))) return '—';
  const [year, number] = String(month).split('-').map(Number);
  return new Date(year, number - 1, 1).toLocaleDateString('id-ID', { month: 'long', year: 'numeric' });
}

export function fmtDuration(hours) {
  const value = Number(hours) || 0;
  if (value >= 24 && value % 24 === 0) return `${value / 24} hari`;
  if (value > 24) return `${Math.floor(value / 24)} hari ${value % 24} jam`;
  return `${value} jam`;
}

export function initials(name) {
  const parts = String(name || '?').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function avatarClass(id) {
  return `av-${(Math.abs(Number(id) || 0) % 5) + 1}`;
}

export function normalizePhone(value) {
  const digits = String(value || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('0')) return `62${digits.slice(1)}`;
  if (digits.startsWith('62')) return digits;
  if (digits.startsWith('8')) return `62${digits}`;
  return digits;
}

export function waLink(phone, message = '') {
  const normalized = normalizePhone(phone);
  return `https://wa.me/${normalized}${message ? `?text=${encodeURIComponent(message)}` : ''}`;
}

export function greeting() {
  const hour = new Date().getHours();
  if (hour < 11) return 'Selamat pagi';
  if (hour < 15) return 'Selamat siang';
  if (hour < 18) return 'Selamat sore';
  return 'Selamat malam';
}

export function greetingName(name) {
  return String(name || '').trim().split(/\s+/)[0] || 'Sobat';
}

export function statusTemplateKey(order) {
  if (order.status === 'siap') return 'wa_ready';
  if (order.payment_status === 'lunas') return 'wa_paid';
  return 'wa_created';
}

export function pad2(value) {
  return String(value).padStart(2, '0');
}

export function todayLocal(date = new Date()) {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

export function currentMonthLocal(date = new Date()) {
  return todayLocal(date).slice(0, 7);
}

export function shiftMonth(month, delta) {
  const [year, number] = String(month).split('-').map(Number);
  const date = new Date(year, number - 1 + delta, 1);
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}`;
}

export function sumBy(items, selector) {
  return items.reduce((sum, item) => sum + (Number(selector(item)) || 0), 0);
}
