import { dbAll, dbGet } from './db';

const PAYMENT_STATUS_SQL = `
  CASE
    WHEN o.total <= 0 OR o.paid_amount >= o.total THEN 'lunas'
    WHEN o.paid_amount > 0 THEN 'sebagian'
    ELSE 'belum'
  END
`;

export function paymentStatus(order) {
  if (Number(order.total) <= 0 || Number(order.paid_amount) >= Number(order.total)) return 'lunas';
  if (Number(order.paid_amount) > 0) return 'sebagian';
  return 'belum';
}

export function itemSummary(items) {
  return items
    .map((item) => {
      if (item.unit === 'kg') {
        return `${item.name} ${Number(item.qty).toLocaleString('id-ID')} kg`;
      }
      return `${item.name} x${Number(item.qty).toLocaleString('id-ID')}`;
    })
    .join(', ');
}

export async function attachItems(orders) {
  if (!orders.length) return orders;
  const ids = orders.map((order) => order.id);
  const placeholders = ids.map(() => '?').join(',');
  const items = await dbAll(
    `SELECT * FROM order_items WHERE order_id IN (${placeholders}) ORDER BY id`,
    ids
  );
  const grouped = new Map();
  for (const item of items) {
    if (!grouped.has(item.order_id)) grouped.set(item.order_id, []);
    grouped.get(item.order_id).push(item);
  }
  for (const order of orders) {
    order.items = grouped.get(order.id) || [];
    order.item_summary = itemSummary(order.items);
    order.remaining = Math.max(0, Number(order.total) - Number(order.paid_amount));
    order.payment_status = paymentStatus(order);
  }
  return orders;
}

export async function getOrderDetail(id) {
  const order = await dbGet(`
    SELECT o.*, c.name AS customer_name, c.phone AS customer_phone, c.address AS customer_address,
           u.name AS cashier_name, ${PAYMENT_STATUS_SQL} AS payment_status
    FROM orders o
    JOIN customers c ON c.id = o.customer_id
    LEFT JOIN users u ON u.id = o.created_by
    WHERE o.id = ?
  `, [id]);
  if (!order) return null;
  order.items = await dbAll('SELECT * FROM order_items WHERE order_id = ? ORDER BY id', [id]);
  order.item_summary = itemSummary(order.items);
  order.payments = await dbAll(`
    SELECT p.*, u.name AS cashier_name
    FROM payments p
    LEFT JOIN users u ON u.id = p.created_by
    WHERE p.order_id = ?
    ORDER BY p.paid_at ASC, p.id ASC
  `, [id]);
  order.remaining = Math.max(0, Number(order.total) - Number(order.paid_amount));
  order.payment_status = paymentStatus(order);
  return order;
}

export const VALID_STATUS = new Set(['baru', 'proses', 'siap', 'selesai', 'batal']);

export async function listOrders({ status = 'all', q = '', payment = 'all', limit = 300 } = {}) {
  const where = [];
  const params = [];

  if (VALID_STATUS.has(status)) {
    where.push('o.status = ?');
    params.push(status);
  }
  if (payment === 'unpaid') {
    where.push("o.status <> 'batal' AND o.paid_amount < o.total");
  } else if (payment === 'paid') {
    where.push('o.total >= 0 AND o.paid_amount >= o.total');
  } else if (payment === 'partial') {
    where.push("o.status <> 'batal' AND o.paid_amount > 0 AND o.paid_amount < o.total");
  }

  const term = String(q || '').trim();
  if (term) {
    const like = `%${term.replace(/[\\%_]/g, '\\$&')}%`;
    where.push("(o.code LIKE ? ESCAPE '\\' OR c.name LIKE ? ESCAPE '\\' OR c.phone LIKE ? ESCAPE '\\' OR c.address LIKE ? ESCAPE '\\')");
    params.push(like, like, like, like);
  }

  const safeLimit = Math.min(Math.max(Number(limit) || 300, 1), 1000);
  const orders = await dbAll(`
    SELECT o.*, c.name AS customer_name, c.phone AS customer_phone, c.address AS customer_address,
           ${PAYMENT_STATUS_SQL} AS payment_status
    FROM orders o
    JOIN customers c ON c.id = o.customer_id
    ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
    ORDER BY o.created_at DESC, o.id DESC
    LIMIT ?
  `, [...params, safeLimit]);
  return attachItems(orders);
}

export async function generateOrderCode(datePrefix) {
  const prefix = `LDY-${datePrefix.replace(/-/g, '').slice(2)}-`;
  const last = await dbGet(
    'SELECT code FROM orders WHERE code LIKE ? ORDER BY id DESC LIMIT 1',
    [`${prefix}%`]
  );
  let sequence = 1;
  if (last) {
    const parsed = Number.parseInt(last.code.slice(prefix.length), 10);
    if (Number.isFinite(parsed)) sequence = parsed + 1;
  }
  return `${prefix}${String(sequence).padStart(3, '0')}`;
}
