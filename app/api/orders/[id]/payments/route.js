import { NextResponse } from 'next/server';
import { dbGet, withTransaction } from '@/lib/db';
import { readBody, routeParams, withAuth } from '@/lib/api';
import { getOrderDetail } from '@/lib/order-service';
import { cleanString, HttpError, intValue, nowLocal, parseId } from '@/lib/utils';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const PAYMENT_METHODS = new Set(['Tunai', 'QRIS', 'Transfer']);

export const POST = withAuth(async (request, context, user) => {
  const { id: rawId } = await routeParams(context);
  const id = parseId(rawId);
  const body = await readBody(request);
  const order = await dbGet('SELECT * FROM orders WHERE id = ?', [id]);
  if (!order) throw new HttpError(404, 'Transaksi tidak ditemukan.');
  if (order.status === 'batal') throw new HttpError(400, 'Transaksi yang dibatalkan tidak dapat menerima pembayaran.');

  const remaining = Math.max(0, Number(order.total) - Number(order.paid_amount));
  if (remaining <= 0) throw new HttpError(400, 'Transaksi ini sudah lunas.');

  const amount = intValue(body.amount, 'Jumlah pembayaran', { min: 1, max: 100000000 });
  const method = String(body.method || '');
  if (!PAYMENT_METHODS.has(method)) throw new HttpError(400, 'Metode pembayaran tidak valid.');
  const note = cleanString(body.note, 'Catatan', { optional: true, max: 200 });
  const applied = Math.min(amount, remaining);
  const change = amount - applied;
  const now = nowLocal();

  await withTransaction(async (tx) => {
    await tx.execute({
      sql: 'INSERT INTO payments (order_id, amount, method, note, paid_at, created_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
      args: [id, applied, method, note, now, user.id, now],
    });
    await tx.execute({
      sql: 'UPDATE orders SET paid_amount = paid_amount + ?, updated_at = ? WHERE id = ?',
      args: [applied, now, id],
    });
  });

  return NextResponse.json({ order: await getOrderDetail(id), applied, change });
});
