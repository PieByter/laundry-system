import { NextResponse } from 'next/server';
import { dbAll, dbGet } from '@/lib/db';
import { withAdmin } from '@/lib/api';
import { assertMonth, currentMonthLocal } from '@/lib/utils';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = withAdmin(async (request) => {
  const params = new URL(request.url).searchParams;
  const month = assertMonth(params.get('month') || currentMonthLocal(), 'Periode gaji');
  const payrolls = await dbAll(`
    SELECT pr.*, e.name AS employee_name, e.position
    FROM payrolls pr
    JOIN employees e ON e.id = pr.employee_id
    WHERE pr.period = ?
    ORDER BY pr.status ASC, e.name COLLATE NOCASE ASC
  `, [month]);
  const employees = await dbAll(`
    SELECT e.*, (SELECT COUNT(*) FROM payrolls pr WHERE pr.employee_id = e.id) AS payroll_count
    FROM employees e
    ORDER BY e.active DESC, e.name COLLATE NOCASE ASC
  `);
  const totals = await dbGet(`
    SELECT
      COALESCE(SUM(CASE WHEN status = 'paid' THEN total ELSE 0 END), 0) AS paid,
      COALESCE(SUM(CASE WHEN status = 'pending' THEN total ELSE 0 END), 0) AS pending,
      COUNT(*) AS count
    FROM payrolls WHERE period = ?
  `, [month]);

  return NextResponse.json({
    month,
    payrolls: payrolls.map((payroll) => ({
      ...payroll,
      base_amount: Number(payroll.base_amount),
      bonus: Number(payroll.bonus),
      deduction: Number(payroll.deduction),
      total: Number(payroll.total),
    })),
    employees: employees.map((employee) => ({
      ...employee,
      active: Number(employee.active),
      payroll_count: Number(employee.payroll_count),
      base_salary: Number(employee.base_salary),
    })),
    totals: {
      paid: Number(totals.paid),
      pending: Number(totals.pending),
      count: Number(totals.count),
      active_employees: employees.filter((employee) => Number(employee.active) === 1).length,
    },
  });
});
