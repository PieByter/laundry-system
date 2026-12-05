import { NextResponse } from 'next/server';
import { dbAll, dbGet, dbRun } from '@/lib/db';
import { readBody, withAdmin } from '@/lib/api';
import { cleanString, HttpError, intValue, nowLocal, validPhone } from '@/lib/utils';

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

export const GET = withAdmin(async () => {
  const employees = await dbAll(`
    SELECT e.*, (SELECT COUNT(*) FROM payrolls pr WHERE pr.employee_id = e.id) AS payroll_count
    FROM employees e
    ORDER BY e.active DESC, e.name COLLATE NOCASE ASC
  `);
  return NextResponse.json({
    employees: employees.map((employee) => ({
      ...employee,
      active: Number(employee.active),
      payroll_count: Number(employee.payroll_count),
    })),
  });
});

export const POST = withAdmin(async (request) => {
  const data = employeePayload(await readBody(request));
  const info = await dbRun(`
    INSERT INTO employees (name, phone, position, base_salary, active, created_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `, [data.name, data.phone, data.position, data.baseSalary, data.active, nowLocal()]);
  return NextResponse.json({ employee: await dbGet('SELECT * FROM employees WHERE id = ?', [info.lastInsertRowid]) }, { status: 201 });
});
