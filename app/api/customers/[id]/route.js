import { NextResponse } from 'next/server';
import { dbAll, dbGet, dbRun } from '@/lib/db';
import { routeParams, withAdmin, withAuth, readBody } from '@/lib/api';
import { cleanString, HttpError, nowLocal, parseId, validPhone } from '@/lib/utils';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function customerPayload(body) {
  const name = cleanString(body.name, 'Nama pelanggan', { min: 2, max: 100 });
  const phone = cleanString(body.phone, 'Nomor telepon', { min: 8, max: 30 });
  if (!validPhone(phone)) throw new HttpError(400, 'Nomor telepon tidak valid (8–15 digit).');
  const address = cleanString(body.address, 'Alamat', { min: 3, max: 300 });
  const notes = cleanString(body.notes, 'Catatan', { optional: true, max: 500 });
  return { name, phone, address, notes };
}

export const GET = withAuth(async (request, context) => {
  const { id: rawId } = await routeParams(context);
  const id = parseId(rawId);
  const customer = await dbGet('SELECT * FROM customers WHERE id = ?', [id]);
  if (!customer) throw new HttpError(404, 'Pelanggan tidak ditemukan.');
  const orders = await dbAll(`
    SELECT id, code, status, weight_kg, total, paid_amount, created_at,
           CASE
             WHEN total <= 0 OR paid_amount >= total THEN 'lunas'
             WHEN paid_amount > 0 THEN 'sebagian'
             ELSE 'belum'
           END AS payment_status
    FROM orders
    WHERE customer_id = ?
    ORDER BY created_at DESC, id DESC
    LIMIT 200
  `, [id]);
  const summary = await dbGet(`
    SELECT COUNT(*) AS order_count,
           COALESCE(SUM(CASE WHEN status <> 'batal' THEN total ELSE 0 END), 0) AS total_spent,
           COALESCE(SUM(CASE WHEN status <> 'batal' THEN total - paid_amount ELSE 0 END), 0) AS total_unpaid
    FROM orders WHERE customer_id = ?
  `, [id]);
  return NextResponse.json({
    customer,
    orders,
    summary: {
      order_count: Number(summary.order_count),
      total_spent: Number(summary.total_spent),
      total_unpaid: Number(summary.total_unpaid),
    },
  });
});

export const PUT = withAuth(async (request, context) => {
  const { id: rawId } = await routeParams(context);
  const id = parseId(rawId);
  const existing = await dbGet('SELECT id FROM customers WHERE id = ?', [id]);
  if (!existing) throw new HttpError(404, 'Pelanggan tidak ditemukan.');
  const data = customerPayload(await readBody(request));
  await dbRun('UPDATE customers SET name = ?, phone = ?, address = ?, notes = ?, updated_at = ? WHERE id = ?', [
    data.name, data.phone, data.address, data.notes, nowLocal(), id,
  ]);
  const customer = await dbGet('SELECT * FROM customers WHERE id = ?', [id]);
  return NextResponse.json({ customer });
});

export const DELETE = withAdmin(async (request, context) => {
  const { id: rawId } = await routeParams(context);
  const id = parseId(rawId);
  const count = await dbGet('SELECT COUNT(*) AS total FROM orders WHERE customer_id = ?', [id]);
  if (Number(count.total) > 0) {
    throw new HttpError(400, 'Pelanggan sudah memiliki riwayat transaksi sehingga tidak bisa dihapus.');
  }
  const info = await dbRun('DELETE FROM customers WHERE id = ?', [id]);
  if (info.rowsAffected === 0) throw new HttpError(404, 'Pelanggan tidak ditemukan.');
  return NextResponse.json({ ok: true });
});
