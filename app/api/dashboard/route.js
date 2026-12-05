import { NextResponse } from 'next/server';
import { dbAll, dbGet } from '@/lib/db';
import { withAuth } from '@/lib/api';
import { listOrders } from '@/lib/order-service';
import {
  APP_TIMEZONE,
  currentMonthLocal,
  lastMonths,
  todayLocal,
  todayLocal as dateKey,
} from '@/lib/utils';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function dayLabel(dateString) {
  const date = new Date(`${dateString}T00:00:00Z`);
  return new Intl.DateTimeFormat('id-ID', { weekday: 'short', timeZone: APP_TIMEZONE }).format(date);
}

export const GET = withAuth(async (request, context, user) => {
  const today = todayLocal();
  const month = currentMonthLocal();

  const todayStats = await dbGet(`
    SELECT COUNT(*) AS orders, COALESCE(SUM(weight_kg), 0) AS weight
    FROM orders
    WHERE substr(created_at, 1, 10) = ? AND status <> 'batal'
  `, [today]);
  const ready = Number((await dbGet("SELECT COUNT(*) AS total FROM orders WHERE status = 'siap'")).total);
  const process = Number((await dbGet("SELECT COUNT(*) AS total FROM orders WHERE status IN ('baru', 'proses')")).total);
  const unpaid = await dbGet(`
    SELECT COUNT(*) AS count, COALESCE(SUM(total - paid_amount), 0) AS total
    FROM orders WHERE status <> 'batal' AND paid_amount < total
  `);
  const statusRows = await dbAll(`
    SELECT status, COUNT(*) AS total FROM orders
    WHERE status <> 'batal'
    GROUP BY status
  `);
  const statusCounts = { baru: 0, proses: 0, siap: 0, selesai: 0 };
  for (const row of statusRows) statusCounts[row.status] = Number(row.total);

  const recent = await listOrders({ limit: 6 });
  const payload = {
    today: {
      orders: Number(todayStats.orders),
      weight: Number(todayStats.weight),
      ready,
      process,
      unpaid_count: Number(unpaid.count),
    },
    status_counts: statusCounts,
    recent,
  };

  if (user.role === 'admin') {
    const income = await dbGet(`
      SELECT COALESCE(SUM(amount), 0) AS total, COUNT(*) AS count
      FROM payments WHERE substr(paid_at, 1, 7) = ?
    `, [month]);
    const expense = await dbGet(`
      SELECT COALESCE(SUM(amount), 0) AS total, COUNT(*) AS count
      FROM expenses WHERE substr(date, 1, 7) = ?
    `, [month]);
    const payroll = await dbGet(`
      SELECT COALESCE(SUM(total), 0) AS total, COUNT(*) AS count
      FROM payrolls WHERE status = 'paid' AND substr(paid_at, 1, 7) = ?
    `, [month]);
    const monthOrders = await dbGet(`
      SELECT COUNT(*) AS orders, COALESCE(SUM(weight_kg), 0) AS weight
      FROM orders WHERE substr(created_at, 1, 7) = ? AND status <> 'batal'
    `, [month]);

    const months = lastMonths(month, 6);
    const start = `${months[0].month}-01`;
    const incomeMap = new Map((await dbAll(`
      SELECT substr(paid_at, 1, 7) AS m, SUM(amount) AS total
      FROM payments WHERE substr(paid_at, 1, 10) >= ? GROUP BY m
    `, [start])).map((row) => [row.m, Number(row.total)]));
    const expenseMap = new Map((await dbAll(`
      SELECT substr(date, 1, 7) AS m, SUM(amount) AS total
      FROM expenses WHERE date >= ? GROUP BY m
    `, [start])).map((row) => [row.m, Number(row.total)]));
    const payrollMap = new Map((await dbAll(`
      SELECT substr(paid_at, 1, 7) AS m, SUM(total) AS total
      FROM payrolls WHERE status = 'paid' AND substr(paid_at, 1, 10) >= ? GROUP BY m
    `, [start])).map((row) => [row.m, Number(row.total)]));

    payload.admin = {
      month,
      income_month: Number(income.total),
      income_count: Number(income.count),
      expense_month: Number(expense.total),
      expense_count: Number(expense.count),
      payroll_month: Number(payroll.total),
      payroll_count: Number(payroll.count),
      net_month: Number(income.total) - Number(expense.total) - Number(payroll.total),
      receivable: Number(unpaid.total),
      receivable_count: Number(unpaid.count),
      orders_month: Number(monthOrders.orders),
      weight_month: Number(monthOrders.weight),
    };
    payload.chart = {
      type: 'finance',
      labels: months.map((m) => m.label),
      income: months.map((m) => incomeMap.get(m.month) || 0),
      expense: months.map((m) => (expenseMap.get(m.month) || 0) + (payrollMap.get(m.month) || 0)),
    };
  } else {
    const days = [];
    const start = dateKey(new Date(Date.now() - 6 * 86400000));
    const counts = new Map((await dbAll(`
      SELECT substr(created_at, 1, 10) AS d, COUNT(*) AS total
      FROM orders
      WHERE status <> 'batal' AND substr(created_at, 1, 10) >= ?
      GROUP BY d
    `, [start])).map((row) => [row.d, Number(row.total)]));
    for (let i = 6; i >= 0; i -= 1) {
      const key = dateKey(new Date(Date.now() - i * 86400000));
      days.push({ date: key, label: dayLabel(key), value: counts.get(key) || 0 });
    }
    payload.chart = {
      type: 'orders',
      labels: days.map((day) => day.label),
      orders: days.map((day) => day.value),
    };
  }

  return NextResponse.json(payload);
});
