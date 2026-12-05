import { NextResponse } from 'next/server';
import { dbGet, dbRun } from '@/lib/db';
import { readBody, routeParams, withAdmin } from '@/lib/api';
import { cleanString, HttpError, intValue, parseId, validPhone } from '@/lib/utils';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function employeePayload(body) {
  const name = cleanString(body.name, 'Nama karyawan', { min: 2, max: 100 });
  const phone = cleanString(body.phone, 'Nomor telepon', { optional: true, max: 30 });
  if (phone && !validPhone(phone)) throw new HttpError(400, 'Nomor telepon karyawan tidak valid.');
  const position = cleanString(body.position, 'Jabatan', { min: 2, max: 80 });
  const baseSalary = intValue(body.base_salary, 'Gaji pokok', { min: 0, max: 1000000000, fallback: 0 });
  const active = body.active === false || body.active === 0 || body.active === '0' ? 0 : 1;
  return { name, phone, position, baseSalary, active };
}

export const PUT = withAdmin(async (request, context) => {
  const { id: rawId } = await routeParams(context);
  const id = parseId(rawId);
  const existing = await dbGet('SELECT id FROM employees WHERE id = ?', [id]);
  if (!existing) throw new HttpError(404, 'Karyawan tidak ditemukan.');
  const data = employeePayload(await readBody(request));
  await dbRun(`
    UPDATE employees SET name = ?, phone = ?, position = ?, base_salary = ?, active = ? WHERE id = ?
  `, [data.name, data.phone, data.position, data.baseSalary, data.active, id]);
  return NextResponse.json({ employee: await dbGet('SELECT * FROM employees WHERE id = ?', [id]) });
});

export const DELETE = withAdmin(async (request, context) => {
  const { id: rawId } = await routeParams(context);
  const id = parseId(rawId);
  const used = await dbGet('SELECT COUNT(*) AS total FROM payrolls WHERE employee_id = ?', [id]);
  if (Number(used.total) > 0) {
    throw new HttpError(400, 'Karyawan sudah memiliki riwayat gaji. Nonaktifkan saja agar riwayat tetap tersimpan.');
  }
  const info = await dbRun('DELETE FROM employees WHERE id = ?', [id]);
  if (info.rowsAffected === 0) throw new HttpError(404, 'Karyawan tidak ditemukan.');
  return NextResponse.json({ ok: true });
});
