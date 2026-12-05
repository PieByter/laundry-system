import { NextResponse } from 'next/server';
import { dbGet, dbRun } from '@/lib/db';
import { readBody, routeParams, withAuth } from '@/lib/api';
import { getOrderDetail, VALID_STATUS } from '@/lib/order-service';
import { HttpError, nowLocal, parseId } from '@/lib/utils';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const PATCH = withAuth(async (request, context, user) => {
  const { id: rawId } = await routeParams(context);
  const id = parseId(rawId);
  const body = await readBody(request);
  const order = await dbGet('SELECT * FROM orders WHERE id = ?', [id]);
  if (!order) throw new HttpError(404, 'Transaksi tidak ditemukan.');

  const status = String(body.status || '');
  if (!VALID_STATUS.has(status)) throw new HttpError(400, 'Status transaksi tidak valid.');
  if (status === 'batal' && user.role !== 'admin') {
    throw new HttpError(403, 'Hanya admin yang dapat membatalkan transaksi.');
  }
  if (order.status === 'batal' && user.role !== 'admin') {
    throw new HttpError(400, 'Transaksi yang dibatalkan hanya bisa diubah oleh admin.');
  }
  if (order.status === status) {
    return NextResponse.json({ order: await getOrderDetail(id) });
  }

  const now = nowLocal();
  let readyAt = order.ready_at;
  let takenAt = order.taken_at;
  if (status === 'siap') {
    readyAt = readyAt || now;
    takenAt = null;
  } else if (status === 'selesai') {
    readyAt = readyAt || now;
    takenAt = now;
  } else if (status === 'baru' || status === 'proses') {
    readyAt = null;
    takenAt = null;
  }

  await dbRun(`
    UPDATE orders
    SET status = ?, ready_at = ?, taken_at = ?, status_updated_at = ?, updated_at = ?
    WHERE id = ?
  `, [status, readyAt, takenAt, now, now, id]);

  return NextResponse.json({ order: await getOrderDetail(id) });
});
