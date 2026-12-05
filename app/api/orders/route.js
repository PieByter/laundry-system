import { NextResponse } from 'next/server';
import { dbGet, withTransaction } from '@/lib/db';
import { readBody, withAuth } from '@/lib/api';
import { getOrderDetail, listOrders, VALID_STATUS, generateOrderCode } from '@/lib/order-service';
import {
  addHours,
  cleanString,
  HttpError,
  intValue,
  nowLocal,
  numValue,
  parseId,
  roundMoney,
  roundQty,
  todayLocal,
} from '@/lib/utils';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const PAYMENT_METHODS = new Set(['Tunai', 'QRIS', 'Transfer']);

export const GET = withAuth(async (request) => {
  const params = new URL(request.url).searchParams;
  const status = VALID_STATUS.has(String(params.get('status') || '')) ? String(params.get('status')) : 'all';
  const payment = ['all', 'unpaid', 'paid', 'partial'].includes(String(params.get('payment') || ''))
    ? String(params.get('payment'))
    : 'all';
  const q = String(params.get('q') || '').trim();
  const limit = params.get('limit');
  const orders = await listOrders({ status, payment, q, limit });
  return NextResponse.json({ orders });
});

export const POST = withAuth(async (request, context, user) => {
  const body = await readBody(request);
  const customerId = parseId(body.customer_id, 'Pelanggan');
  const customer = await dbGet('SELECT * FROM customers WHERE id = ?', [customerId]);
  if (!customer) throw new HttpError(400, 'Pelanggan tidak ditemukan.');

  if (!Array.isArray(body.items) || body.items.length === 0) {
    throw new HttpError(400, 'Tambahkan minimal satu layanan ke pesanan.');
  }
  if (body.items.length > 40) throw new HttpError(400, 'Terlalu banyak item dalam satu pesanan.');

  const merged = new Map();
  for (const raw of body.items) {
    const packageId = parseId(raw?.package_id, 'Paket');
    const qty = numValue(raw?.qty, 'Jumlah', { min: 0.1, max: 999 });
    merged.set(packageId, (merged.get(packageId) || 0) + qty);
  }

  let subtotal = 0;
  let weight = 0;
  let maxDuration = 0;
  const items = [];
  for (const [packageId, rawQty] of merged) {
    const pkg = await dbGet('SELECT * FROM packages WHERE id = ?', [packageId]);
    if (!pkg) throw new HttpError(400, 'Salah satu paket tidak ditemukan.');
    if (!pkg.active) throw new HttpError(400, `Paket "${pkg.name}" sedang nonaktif.`);
    const qty = roundQty(rawQty);
    if (qty <= 0 || qty > 999) throw new HttpError(400, 'Jumlah item tidak valid.');
    if (pkg.unit === 'pcs' && Math.abs(qty - Math.round(qty)) > 0.001) {
      throw new HttpError(400, `Jumlah paket "${pkg.name}" harus berupa bilangan bulat.`);
    }
    const lineSubtotal = roundMoney(Number(pkg.price) * qty);
    subtotal += lineSubtotal;
    if (pkg.unit === 'kg') weight += qty;
    maxDuration = Math.max(maxDuration, Number(pkg.duration_hours) || 48);
    items.push({
      package_id: Number(pkg.id),
      name: pkg.name,
      unit: pkg.unit,
      price: Number(pkg.price),
      qty,
      subtotal: lineSubtotal,
    });
  }
  weight = roundQty(weight);

  const discount = intValue(body.discount, 'Diskon', { min: 0, max: 100000000, fallback: 0 });
  const extraFee = intValue(body.extra_fee, 'Biaya tambahan', { min: 0, max: 100000000, fallback: 0 });
  const total = subtotal - discount + extraFee;
  if (total < 0) throw new HttpError(400, 'Diskon melebihi total pesanan.');
  const notes = cleanString(body.notes, 'Catatan', { optional: true, max: 500 });

  let payment = null;
  if (body.payment && Number(body.payment.amount) > 0) {
    const amount = intValue(body.payment.amount, 'Jumlah pembayaran', { min: 1, max: 100000000 });
    const method = String(body.payment.method || '');
    if (!PAYMENT_METHODS.has(method)) throw new HttpError(400, 'Metode pembayaran tidak valid.');
    if (total > 0) {
      const applied = Math.min(amount, total);
      payment = { amount, applied, method, change: amount - applied };
    }
  }

  const nowDate = new Date();
  const now = nowLocal(nowDate);
  const dueAt = addHours(maxDuration || 48, nowDate);
  const code = await generateOrderCode(todayLocal(nowDate));

  const orderId = await withTransaction(async (tx) => {
    const info = await tx.execute({
      sql: `
        INSERT INTO orders (
          code, customer_id, status, weight_kg, subtotal, discount, extra_fee, total, paid_amount,
          notes, due_at, intake_at, status_updated_at, created_by, created_at, updated_at
        ) VALUES (?, ?, 'baru', ?, ?, ?, ?, ?, 0, ?, ?, ?, ?, ?, ?, ?)
      `,
      args: [
        code, customerId, weight, subtotal, discount, extraFee, total, notes,
        dueAt, now, now, user.id, now, now,
      ],
    });
    const newOrderId = Number(info.lastInsertRowid);
    for (const item of items) {
      await tx.execute({
        sql: 'INSERT INTO order_items (order_id, package_id, name, unit, price, qty, subtotal) VALUES (?, ?, ?, ?, ?, ?, ?)',
        args: [newOrderId, item.package_id, item.name, item.unit, item.price, item.qty, item.subtotal],
      });
    }
    if (payment) {
      await tx.execute({
        sql: 'INSERT INTO payments (order_id, amount, method, note, paid_at, created_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
        args: [newOrderId, payment.applied, payment.method, 'Pembayaran saat order', now, user.id, now],
      });
      await tx.execute({
        sql: 'UPDATE orders SET paid_amount = ? WHERE id = ?',
        args: [payment.applied, newOrderId],
      });
    }
    return newOrderId;
  });

  const order = await getOrderDetail(orderId);
  return NextResponse.json({ order, change: payment ? payment.change : 0 }, { status: 201 });
});
