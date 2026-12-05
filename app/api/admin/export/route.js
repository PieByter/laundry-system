import { withAdmin } from '@/lib/api';
import { dbAll, getSettings } from '@/lib/db';
import { nowLocal, todayLocal } from '@/lib/utils';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = withAdmin(async () => {
  const settings = await getSettings();
  const tables = ['users', 'customers', 'packages', 'orders', 'order_items', 'payments', 'expenses', 'employees', 'payrolls'];
  const data = {};
  for (const table of tables) {
    if (table === 'users') {
      data.users = await dbAll('SELECT id, name, username, role, active, created_at FROM users ORDER BY id');
    } else {
      data[table] = await dbAll(`SELECT * FROM ${table} ORDER BY id`);
    }
  }
  const payload = {
    exported_at: nowLocal(),
    app: 'Laundry POS',
    version: 2,
    store: settings.store_name || 'LaundryKu',
    settings,
    data,
  };
  return new Response(JSON.stringify(payload, null, 2), {
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Disposition': `attachment; filename="data-laundry-${todayLocal()}.json"`,
    },
  });
});
