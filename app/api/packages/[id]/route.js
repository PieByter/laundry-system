import { NextResponse } from 'next/server';
import { dbAll, dbGet, dbRun } from '@/lib/db';
import { readBody, routeParams, withAdmin } from '@/lib/api';
import { cleanString, HttpError, intValue, parseId } from '@/lib/utils';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function packagePayload(body) {
  const name = cleanString(body.name, 'Nama paket', { min: 2, max: 100 });
  const unit = String(body.unit || '');
  if (!['kg', 'pcs'].includes(unit)) throw new HttpError(400, 'Satuan paket harus kg atau pcs.');
  const price = intValue(body.price, 'Harga', { min: 100, max: 10000000 });
  const duration = intValue(body.duration_hours, 'Estimasi pengerjaan', { min: 1, max: 720 });
  const description = cleanString(body.description, 'Deskripsi', { optional: true, max: 300 });
  const active = body.active === false || body.active === 0 || body.active === '0' ? 0 : 1;
  return { name, unit, price, duration, description, active };
}

export const PUT = withAdmin(async (request, context) => {
  const { id: rawId } = await routeParams(context);
  const id = parseId(rawId);
  const existing = await dbGet('SELECT id FROM packages WHERE id = ?', [id]);
  if (!existing) throw new HttpError(404, 'Paket tidak ditemukan.');
  const data = packagePayload(await readBody(request));
  await dbRun(`
    UPDATE packages SET name = ?, unit = ?, price = ?, duration_hours = ?, description = ?, active = ?
    WHERE id = ?
  `, [data.name, data.unit, data.price, data.duration, data.description, data.active, id]);
  const pkg = await dbGet('SELECT * FROM packages WHERE id = ?', [id]);
  return NextResponse.json({ package: pkg });
});

export const DELETE = withAdmin(async (request, context) => {
  const { id: rawId } = await routeParams(context);
  const id = parseId(rawId);
  const used = await dbGet('SELECT COUNT(*) AS total FROM order_items WHERE package_id = ?', [id]);
  if (Number(used.total) > 0) {
    throw new HttpError(400, 'Paket ini sudah pernah dipakai di transaksi. Nonaktifkan saja agar tetap tersimpan di riwayat.');
  }
  const info = await dbRun('DELETE FROM packages WHERE id = ?', [id]);
  if (info.rowsAffected === 0) throw new HttpError(404, 'Paket tidak ditemukan.');
  return NextResponse.json({ ok: true });
});
