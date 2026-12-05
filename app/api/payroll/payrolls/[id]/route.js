import { NextResponse } from 'next/server';
import { dbGet, dbRun } from '@/lib/db';
import { readBody, routeParams, withAdmin } from '@/lib/api';
import { cleanString, HttpError, intValue, nowLocal, parseId } from '@/lib/utils';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function payrollNumbers(body, fallbackBase) {
  const base = intValue(body.base_amount, 'Gaji pokok', { min: 0, max: 1000000000, fallback: fallbackBase });
  const bonus = intValue(body.bonus, 'Bonus', { min: 0, max: 1000000000, fallback: 0 });
  const deduction = intValue(body.deduction, 'Potongan', { min: 0, max: 1000000000, fallback: 0 });
  if (deduction > base + bonus) throw new HttpError(400, 'Potongan tidak boleh melebihi gaji pokok ditambah bonus.');
  return { base, bonus, deduction, total: base + bonus - deduction };
}

export const PUT = withAdmin(async (request, context) => {
  const { id: rawId } = await routeParams(context);
  const id = parseId(rawId);
  const payroll = await dbGet('SELECT * FROM payrolls WHERE id = ?', [id]);
  if (!payroll) throw new HttpError(404, 'Data gaji tidak ditemukan.');
  if (payroll.status === 'paid') {
    throw new HttpError(400, 'Gaji yang sudah dibayar tidak bisa diubah. Batalkan pembayaran terlebih dahulu.');
  }
  const body = await readBody(request);
  const numbers = payrollNumbers(body, Number(payroll.base_amount));
  const note = cleanString(body.note, 'Catatan', { optional: true, max: 300 });
  await dbRun('UPDATE payrolls SET base_amount = ?, bonus = ?, deduction = ?, total = ?, note = ? WHERE id = ?', [
    numbers.base, numbers.bonus, numbers.deduction, numbers.total, note, id,
  ]);
  return NextResponse.json({ payroll: await dbGet('SELECT * FROM payrolls WHERE id = ?', [id]) });
});

export const PATCH = withAdmin(async (request, context) => {
  const { id: rawId } = await routeParams(context);
  const id = parseId(rawId);
  const payroll = await dbGet('SELECT * FROM payrolls WHERE id = ?', [id]);
  if (!payroll) throw new HttpError(404, 'Data gaji tidak ditemukan.');
  const body = await readBody(request);
  const status = String(body.status || '');
  if (!['paid', 'pending'].includes(status)) throw new HttpError(400, 'Status gaji tidak valid.');
  const paidAt = status === 'paid' ? nowLocal() : null;
  await dbRun('UPDATE payrolls SET status = ?, paid_at = ? WHERE id = ?', [status, paidAt, id]);
  return NextResponse.json({ payroll: await dbGet('SELECT * FROM payrolls WHERE id = ?', [id]) });
});

export const DELETE = withAdmin(async (request, context) => {
  const { id: rawId } = await routeParams(context);
  const id = parseId(rawId);
  const payroll = await dbGet('SELECT * FROM payrolls WHERE id = ?', [id]);
  if (!payroll) throw new HttpError(404, 'Data gaji tidak ditemukan.');
  if (payroll.status === 'paid') {
    throw new HttpError(400, 'Gaji yang sudah dibayar tidak bisa dihapus. Batalkan pembayaran terlebih dahulu.');
  }
  await dbRun('DELETE FROM payrolls WHERE id = ?', [id]);
  return NextResponse.json({ ok: true });
});
