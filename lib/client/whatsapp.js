import { fmtDateTime, fmtRp, fmtWeight, normalizePhone, waLink } from '@/lib/format';

const DEFAULT_TEMPLATES = {
  wa_created: 'Halo {nama} 👋\n\nTerima kasih sudah laundry di {toko}.\nOrder *{kode}* sudah kami terima.\nEstimasi selesai: {estimasi}\nTotal: {total}\n\nKami kabari lagi kalau cucian sudah siap diambil ya.',
  wa_ready: 'Halo {nama} 👋\n\nKabar baik! Cucian dengan kode *{kode}* sudah *SIAP DIAMBIL* di {toko}.\nTotal: {total}\n\nAlamat: {alamat_toko}\nTelp: {telepon_toko}\n\nTerima kasih 🙏',
  wa_paid: 'Halo {nama}, pembayaran order *{kode}* sebesar {dibayar} sudah kami terima. Terima kasih 🙏',
};

export function buildWaMessage(order, settings = {}, templateKey) {
  const template = settings?.[templateKey] || DEFAULT_TEMPLATES[templateKey] || DEFAULT_TEMPLATES.wa_created;
  const values = {
    nama: order.customer_name || 'Pelanggan',
    kode: order.code || '',
    total: fmtRp(order.total),
    dibayar: fmtRp(order.paid_amount),
    status: order.status || '',
    berat: Number(order.weight_kg) > 0 ? fmtWeight(order.weight_kg) : '-',
    toko: settings?.store_name || 'LaundryKu',
    alamat_toko: settings?.address || '',
    telepon_toko: settings?.phone || '',
    estimasi: fmtDateTime(order.due_at),
  };
  return String(template).replace(/\{(\w+)\}/g, (match, key) => (values[key] !== undefined ? values[key] : match));
}

export function openWhatsApp(order, settings, templateKey) {
  const phone = order.customer_phone || '';
  if (!normalizePhone(phone) || normalizePhone(phone).length < 8) return false;
  const message = buildWaMessage(order, settings, templateKey);
  window.open(waLink(phone, message), '_blank', 'noopener');
  return true;
}

export function openWhatsAppChat(phone) {
  if (!normalizePhone(phone) || normalizePhone(phone).length < 8) return false;
  window.open(waLink(phone), '_blank', 'noopener');
  return true;
}
