import { dbAll, dbGet } from './db';
import { lastMonths, monthLabel } from './utils';

export async function getFinanceData(month) {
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
  const unpaid = await dbGet(`
    SELECT COUNT(*) AS count, COALESCE(SUM(total - paid_amount), 0) AS total
    FROM orders WHERE status <> 'batal' AND paid_amount < total
  `);
  const orders = await dbGet(`
    SELECT COUNT(*) AS count, COALESCE(SUM(weight_kg), 0) AS weight
    FROM orders WHERE substr(created_at, 1, 7) = ? AND status <> 'batal'
  `, [month]);

  const payments = await dbAll(`
    SELECT p.*, o.code, o.total AS order_total,
           c.name AS customer_name, u.name AS cashier_name
    FROM payments p
    JOIN orders o ON o.id = p.order_id
    JOIN customers c ON c.id = o.customer_id
    LEFT JOIN users u ON u.id = p.created_by
    WHERE substr(p.paid_at, 1, 7) = ?
    ORDER BY p.paid_at DESC, p.id DESC
    LIMIT 500
  `, [month]);

  const expenses = await dbAll(`
    SELECT e.*, u.name AS created_by_name
    FROM expenses e
    LEFT JOIN users u ON u.id = e.created_by
    WHERE substr(e.date, 1, 7) = ?
    ORDER BY e.date DESC, e.id DESC
    LIMIT 500
  `, [month]);

  const payrolls = await dbAll(`
    SELECT pr.*, e.name AS employee_name, e.position
    FROM payrolls pr
    JOIN employees e ON e.id = pr.employee_id
    WHERE pr.status = 'paid' AND substr(pr.paid_at, 1, 7) = ?
    ORDER BY pr.paid_at DESC, pr.id DESC
  `, [month]);

  const categories = await dbAll(`
    SELECT category, SUM(amount) AS total, COUNT(*) AS count
    FROM expenses WHERE substr(date, 1, 7) = ?
    GROUP BY category ORDER BY total DESC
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

  return {
    month,
    month_label: monthLabel(month, false),
    income: { total: Number(income.total), count: Number(income.count) },
    expense: { total: Number(expense.total), count: Number(expense.count) },
    payroll: { total: Number(payroll.total), count: Number(payroll.count) },
    net: Number(income.total) - Number(expense.total) - Number(payroll.total),
    receivable: { total: Number(unpaid.total), count: Number(unpaid.count) },
    orders: { count: Number(orders.count), weight: Number(orders.weight) },
    payments,
    expenses,
    payrolls,
    categories: categories.map((row) => ({ ...row, total: Number(row.total), count: Number(row.count) })),
    chart: {
      labels: months.map((m) => m.label),
      income: months.map((m) => incomeMap.get(m.month) || 0),
      expense: months.map((m) => (expenseMap.get(m.month) || 0) + (payrollMap.get(m.month) || 0)),
    },
  };
}
