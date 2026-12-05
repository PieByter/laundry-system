import { NextResponse } from 'next/server';
import { dbGet, dbRun } from '@/lib/db';
import { readBody, routeParams, withAdmin } from '@/lib/api';
import { assertDate, cleanString, HttpError, intValue, parseId } from '@/lib/utils';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function expensePayload(body) {
  return {
    date: assertDate(String(body.date || ''), 'Tanggal pengeluaran'),
    category: cleanString(body.category, 'Kategori', { min: 2, max: 60 }),
    description: cleanString(body.description, 'Keterangan', { min: 2, max: 250 }),
    amount: intValue(body.amount, 'Jumlah', { min: 100, max: 1000000000 }),
  };
}

export const PUT = withAdmin(async (request, context) => {
  const { id: rawId } = await routeParams(context);
  const id = parseId(rawId);
  const existing = await dbGet('SELECT id FROM expenses WHERE id = ?', [id]);
  if (!existing) throw new HttpError(404, 'Pengeluaran tidak ditemukan.');
  const data = expensePayload(await readBody(request));
  await dbRun('UPDATE expenses SET date = ?, category = ?, description = ?, amount = ? WHERE id = ?', [
    data.date, data.category, data.description, data.amount, id,
  ]);
  return NextResponse.json({ expense: await dbGet('SELECT * FROM expenses WHERE id = ?', [id]) });
});

export const DELETE = withAdmin(async (request, context) => {
  const { id: rawId } = await routeParams(context);
  const id = parseId(rawId);
  const info = await dbRun('DELETE FROM expenses WHERE id = ?', [id]);
  if (info.rowsAffected === 0) throw new HttpError(404, 'Pengeluaran tidak ditemukan.');
  return NextResponse.json({ ok: true });
});
