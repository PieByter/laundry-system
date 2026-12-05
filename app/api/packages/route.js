import { NextResponse } from 'next/server';
import { dbAll, dbGet, dbRun } from '@/lib/db';
import { readBody, withAdmin, withAuth } from '@/lib/api';
import { cleanString, HttpError, intValue, nowLocal } from '@/lib/utils';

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

export const GET = withAuth(async (request, context, user) => {
  const showAll = user.role === 'admin' && new URL(request.url).searchParams.get('all') === '1';
  const packages = await dbAll(`
    SELECT p.*, (SELECT COUNT(*) FROM order_items oi WHERE oi.package_id = p.id) AS used_count
    FROM packages p
    ${showAll ? '' : 'WHERE p.active = 1'}
    ORDER BY p.unit ASC, p.name COLLATE NOCASE ASC
  `);
  return NextResponse.json({
    packages: packages.map((pkg) => ({ ...pkg, used_count: Number(pkg.used_count), active: Number(pkg.active) })),
  });
});

export const POST = withAdmin(async (request) => {
  const data = packagePayload(await readBody(request));
  const info = await dbRun(`
    INSERT INTO packages (name, unit, price, duration_hours, description, active, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `, [data.name, data.unit, data.price, data.duration, data.description, data.active, nowLocal()]);
  const pkg = await dbGet('SELECT * FROM packages WHERE id = ?', [info.lastInsertRowid]);
  return NextResponse.json({ package: pkg }, { status: 201 });
});
