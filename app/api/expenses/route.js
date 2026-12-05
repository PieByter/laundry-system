import { NextResponse } from 'next/server';
import { dbAll, dbGet, dbRun } from '@/lib/db';
import { readBody, withAdmin } from '@/lib/api';
import { assertDate, assertMonth, cleanString, currentMonthLocal, intValue, nowLocal } from '@/lib/utils';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function expensePayload(body) {
  const date = assertDate(String(body.date || ''), 'Tanggal pengeluaran');
  const category = cleanString(body.category, 'Kategori', { min: 2, max: 60 });
  const description = cleanString(body.description, 'Keterangan', { min: 2, max: 250 });
  const amount = intValue(body.amount, 'Jumlah', { min: 100, max: 1000000000 });
  return { date, category, description, amount };
}

export const GET = withAdmin(async (request) => {
  const params = new URL(request.url).searchParams;
  const month = assertMonth(params.get('month') || currentMonthLocal());
  const expenses = await dbAll(`
    SELECT e.*, u.name AS created_by_name
    FROM expenses e
    LEFT JOIN users u ON u.id = e.created_by
    WHERE substr(e.date, 1, 7) = ?
    ORDER BY e.date DESC, e.id DESC
  `, [month]);
  return NextResponse.json({ expenses, month });
});

export const POST = withAdmin(async (request, context, user) => {
  const data = expensePayload(await readBody(request));
  const info = await dbRun(`
    INSERT INTO expenses (date, category, description, amount, created_by, created_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `, [data.date, data.category, data.description, data.amount, user.id, nowLocal()]);
  const expense = await dbGet('SELECT * FROM expenses WHERE id = ?', [info.lastInsertRowid]);
  return NextResponse.json({ expense }, { status: 201 });
});
