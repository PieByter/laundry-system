import { NextResponse } from 'next/server';
import { dbAll, dbGet, dbRun } from '@/lib/db';
import { withAdmin, withAuth, readBody } from '@/lib/api';
import { cleanString, HttpError, nowLocal, validPhone } from '@/lib/utils';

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

export const GET = withAuth(async (request) => {
  const q = String(new URL(request.url).searchParams.get('q') || '').trim();
  const params = [];
  let where = '';
  if (q) {
    const like = `%${q.replace(/[\\%_]/g, '\\$&')}%`;
    where = "WHERE c.name LIKE ? ESCAPE '\\' OR c.phone LIKE ? ESCAPE '\\' OR c.address LIKE ? ESCAPE '\\'";
    params.push(like, like, like);
  }
  const customers = await dbAll(`
    SELECT c.*,
           COUNT(o.id) AS order_count,
           COALESCE(SUM(CASE WHEN o.status <> 'batal' THEN o.total ELSE 0 END), 0) AS total_spent,
           MAX(o.created_at) AS last_order_at
    FROM customers c
    LEFT JOIN orders o ON o.customer_id = c.id
    ${where}
    GROUP BY c.id
    ORDER BY c.name COLLATE NOCASE ASC
    LIMIT 1000
  `, params);
  return NextResponse.json({ customers: customers.map((customer) => ({
    ...customer,
    order_count: Number(customer.order_count),
    total_spent: Number(customer.total_spent),
  })) });
});

export const POST = withAuth(async (request) => {
  const data = customerPayload(await readBody(request));
  const now = nowLocal();
  const info = await dbRun(
    'INSERT INTO customers (name, phone, address, notes, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)',
    [data.name, data.phone, data.address, data.notes, now, now]
  );
  const customer = await dbGet('SELECT * FROM customers WHERE id = ?', [info.lastInsertRowid]);
  return NextResponse.json({ customer }, { status: 201 });
});
