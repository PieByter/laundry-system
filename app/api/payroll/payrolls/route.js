import { NextResponse } from 'next/server';
import { dbGet, dbRun } from '@/lib/db';
import { readBody, withAdmin } from '@/lib/api';
import { assertMonth, cleanString, currentMonthLocal, HttpError, intValue, nowLocal, parseId } from '@/lib/utils';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function payrollNumbers(body, fallbackBase) {
  const base = intValue(body.base_amount, 'Gaji pokok', { min: 0, max: 1000000000, fallback: fallbackBase });
  const bonus = intValue(body.bonus, 'Bonus', { min: 0, max: 1000000000, fallback: 0 });
  const deduction = intValue(body.deduction, 'Potongan', { min: 0, max: 1000000000, fallback: 0 });
  if (deduction > base + bonus) throw new HttpError(400, 'Potongan tidak boleh melebihi gaji pokok ditambah bonus.');
  return { base, bonus, deduction, total: base + bonus - deduction };
}

export const POST = withAdmin(async (request, context, user) => {
  const body = await readBody(request);
  const employeeId = parseId(body.employee_id, 'Karyawan');
  const employee = await dbGet('SELECT * FROM employees WHERE id = ?', [employeeId]);
  if (!employee) throw new HttpError(404, 'Karyawan tidak ditemukan.');
  if (!Number(employee.active)) throw new HttpError(400, 'Karyawan sedang nonaktif.');
  const period = assertMonth(String(body.period || currentMonthLocal()), 'Periode gaji');
  const duplicate = await dbGet('SELECT id FROM payrolls WHERE employee_id = ? AND period = ?', [employeeId, period]);
  if (duplicate) throw new HttpError(400, `Gaji ${employee.name} untuk periode ${period} sudah dibuat.`);

  const numbers = payrollNumbers(body, Number(employee.base_salary));
  const status = body.status === 'paid' ? 'paid' : 'pending';
  const note = cleanString(body.note, 'Catatan', { optional: true, max: 300 });
  const now = nowLocal();
  const info = await dbRun(`
    INSERT INTO payrolls (employee_id, period, base_amount, bonus, deduction, total, status, paid_at, note, created_by, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `, [
    employeeId, period, numbers.base, numbers.bonus, numbers.deduction, numbers.total,
    status, status === 'paid' ? now : null, note, user.id, now,
  ]);
  return NextResponse.json({ payroll: await dbGet('SELECT * FROM payrolls WHERE id = ?', [info.lastInsertRowid]) }, { status: 201 });
});
