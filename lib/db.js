import fs from 'node:fs';
import path from 'node:path';
import { createClient } from '@libsql/client';
import { hashPassword } from './password';
import { nowLocal } from './utils';

const LOCAL_FILE_URL = 'file:data/laundry.db';
const IS_VERCEL = process.env.VERCEL === '1';

const DEFAULT_SETTINGS = {
  store_name: 'LaundryKu',
  tagline: 'Bersih, wangi, tepat waktu.',
  address: 'Jl. Melati No. 12, Sukamaju',
  phone: '0812-3456-7890',
  receipt_footer: 'Terima kasih telah mempercayakan cucian Anda.',
  wa_created: 'Halo {nama} 👋\n\nTerima kasih sudah laundry di {toko}.\nOrder *{kode}* sudah kami terima.\nEstimasi selesai: {estimasi}\nTotal: {total}\n\nKami kabari lagi kalau cucian sudah siap diambil ya.',
  wa_ready: 'Halo {nama} 👋\n\nKabar baik! Cucian dengan kode *{kode}* sudah *SIAP DIAMBIL* di {toko}.\nTotal: {total}\n\nAlamat: {alamat_toko}\nTelp: {telepon_toko}\n\nTerima kasih 🙏',
  wa_paid: 'Halo {nama}, pembayaran order *{kode}* sebesar {dibayar} sudah kami terima. Terima kasih 🙏',
};

const DEFAULT_PACKAGES = [
  ['Cuci Kering Lipat', 'kg', 7000, 48, 'Dicuci, dikeringkan, lalu dilipat rapi.'],
  ['Cuci Setrika', 'kg', 10000, 72, 'Dicuci bersih, disetrika, dan dilipat.'],
  ['Setrika Saja', 'kg', 6000, 48, 'Pakaian bersih disetrika dan dilipat.'],
  ['Cuci Kering Express', 'kg', 14000, 8, 'Selesai dalam 8 jam untuk kebutuhan mendesak.'],
  ['Bed Cover', 'pcs', 30000, 72, 'Bed cover ukuran hingga 200 x 200 cm.'],
  ['Selimut', 'pcs', 25000, 72, 'Selimut tebal, dicuci dan dikeringkan.'],
  ['Gorden', 'pcs', 20000, 72, 'Harga per lembar, maksimal 3 x 2 meter.'],
  ['Sepatu', 'pcs', 35000, 96, 'Cuci sepatu per pasang.'],
];

const SCHEMA = `
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    username TEXT NOT NULL UNIQUE COLLATE NOCASE,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL CHECK (role IN ('admin', 'kasir')),
    active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires_at INTEGER NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS customers (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    phone TEXT NOT NULL,
    address TEXT NOT NULL,
    notes TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS packages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    unit TEXT NOT NULL CHECK (unit IN ('kg', 'pcs')),
    price INTEGER NOT NULL,
    duration_hours INTEGER NOT NULL DEFAULT 48,
    description TEXT NOT NULL DEFAULT '',
    active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS orders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    code TEXT NOT NULL UNIQUE,
    customer_id INTEGER NOT NULL REFERENCES customers(id),
    status TEXT NOT NULL DEFAULT 'baru' CHECK (status IN ('baru', 'proses', 'siap', 'selesai', 'batal')),
    weight_kg REAL NOT NULL DEFAULT 0,
    subtotal INTEGER NOT NULL DEFAULT 0,
    discount INTEGER NOT NULL DEFAULT 0,
    extra_fee INTEGER NOT NULL DEFAULT 0,
    total INTEGER NOT NULL DEFAULT 0,
    paid_amount INTEGER NOT NULL DEFAULT 0,
    notes TEXT NOT NULL DEFAULT '',
    due_at TEXT,
    intake_at TEXT NOT NULL,
    ready_at TEXT,
    taken_at TEXT,
    status_updated_at TEXT NOT NULL,
    created_by INTEGER REFERENCES users(id),
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS order_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    package_id INTEGER REFERENCES packages(id),
    name TEXT NOT NULL,
    unit TEXT NOT NULL,
    price INTEGER NOT NULL,
    qty REAL NOT NULL,
    subtotal INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS payments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    amount INTEGER NOT NULL,
    method TEXT NOT NULL,
    note TEXT NOT NULL DEFAULT '',
    paid_at TEXT NOT NULL,
    created_by INTEGER REFERENCES users(id),
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS expenses (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    date TEXT NOT NULL,
    category TEXT NOT NULL,
    description TEXT NOT NULL,
    amount INTEGER NOT NULL,
    created_by INTEGER REFERENCES users(id),
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS employees (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    phone TEXT NOT NULL DEFAULT '',
    position TEXT NOT NULL,
    base_salary INTEGER NOT NULL DEFAULT 0,
    active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS payrolls (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    employee_id INTEGER NOT NULL REFERENCES employees(id),
    period TEXT NOT NULL,
    base_amount INTEGER NOT NULL,
    bonus INTEGER NOT NULL DEFAULT 0,
    deduction INTEGER NOT NULL DEFAULT 0,
    total INTEGER NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'paid')),
    paid_at TEXT,
    note TEXT NOT NULL DEFAULT '',
    created_by INTEGER REFERENCES users(id),
    created_at TEXT NOT NULL,
    UNIQUE (employee_id, period)
  );

  CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_orders_created_at ON orders(created_at);
  CREATE INDEX IF NOT EXISTS idx_orders_customer ON orders(customer_id);
  CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);
  CREATE INDEX IF NOT EXISTS idx_payments_paid_at ON payments(paid_at);
  CREATE INDEX IF NOT EXISTS idx_expenses_date ON expenses(date);
  CREATE INDEX IF NOT EXISTS idx_payrolls_period ON payrolls(period);
  CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);
`;

let client = null;
let initPromise = null;

function createDbClient() {
  const configuredUrl = process.env.TURSO_DATABASE_URL;
  if (IS_VERCEL && !configuredUrl) {
    throw new Error('Database belum dikonfigurasi. Tambahkan TURSO_DATABASE_URL dan TURSO_AUTH_TOKEN pada Environment Variables Vercel.');
  }
  const url = configuredUrl || LOCAL_FILE_URL;
  if (url.startsWith('file:')) {
    fs.mkdirSync(path.join(process.cwd(), 'data'), { recursive: true });
  }
  return createClient({
    url,
    authToken: process.env.TURSO_AUTH_TOKEN,
    intMode: 'number',
  });
}

export function getDb() {
  if (!client) client = createDbClient();
  return client;
}

async function seed(db) {
  const now = nowLocal();
  const userResult = await db.execute('SELECT COUNT(*) AS total FROM users');
  if (Number(userResult.rows[0]?.total || 0) === 0) {
    const adminUsername = process.env.SEED_ADMIN_USERNAME || 'admin';
    const adminPassword = process.env.SEED_ADMIN_PASSWORD || (IS_VERCEL ? '' : 'admin123');
    if (!adminPassword) {
      throw new Error('SEED_ADMIN_PASSWORD wajib diatur di Environment Variables sebelum login pertama pada Vercel.');
    }
    const kasirUsername = process.env.SEED_KASIR_USERNAME || 'kasir';
    const kasirPassword = process.env.SEED_KASIR_PASSWORD || (IS_VERCEL ? '' : 'kasir123');
    const usersToSeed = [
      {
        sql: 'INSERT OR IGNORE INTO users (name, username, password_hash, role, active, created_at) VALUES (?, ?, ?, ?, 1, ?)',
        args: ['Admin Toko', adminUsername, hashPassword(adminPassword), 'admin', now],
      },
    ];
    if (kasirPassword) {
      usersToSeed.push({
        sql: 'INSERT OR IGNORE INTO users (name, username, password_hash, role, active, created_at) VALUES (?, ?, ?, ?, 1, ?)',
        args: ['Kasir 1', kasirUsername, hashPassword(kasirPassword), 'kasir', now],
      });
    }
    await db.batch(usersToSeed);
  }

  const settingResult = await db.execute('SELECT COUNT(*) AS total FROM settings');
  if (Number(settingResult.rows[0]?.total || 0) < Object.keys(DEFAULT_SETTINGS).length) {
    const settingStatements = Object.entries(DEFAULT_SETTINGS).map(([key, value]) => ({
      sql: 'INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)',
      args: [key, value],
    }));
    await db.batch(settingStatements);
  }

  const packageResult = await db.execute('SELECT COUNT(*) AS total FROM packages');
  if (Number(packageResult.rows[0]?.total || 0) === 0) {
    await db.batch(DEFAULT_PACKAGES.map((pkg) => ({
      sql: 'INSERT INTO packages (name, unit, price, duration_hours, description, active, created_at) VALUES (?, ?, ?, ?, ?, 1, ?)',
      args: [...pkg, now],
    })));
  }
}

async function initialize() {
  const db = getDb();
  if ((process.env.TURSO_DATABASE_URL || LOCAL_FILE_URL).startsWith('file:')) {
    try {
      await db.execute('PRAGMA journal_mode = WAL');
      await db.execute('PRAGMA foreign_keys = ON');
    } catch {
      // Pragmas are best-effort for local development.
    }
  }
  await db.executeMultiple(SCHEMA);
  await seed(db);
}

export async function ensureDb() {
  if (!initPromise) {
    initPromise = initialize().catch((error) => {
      initPromise = null;
      throw error;
    });
  }
  return initPromise;
}

export async function dbAll(sql, args = []) {
  await ensureDb();
  const result = await getDb().execute({ sql, args });
  return result.rows.map((row) => ({ ...row }));
}

export async function dbGet(sql, args = []) {
  const rows = await dbAll(sql, args);
  return rows[0] || null;
}

export async function dbRun(sql, args = []) {
  await ensureDb();
  const result = await getDb().execute({ sql, args });
  return {
    rowsAffected: result.rowsAffected,
    lastInsertRowid: result.lastInsertRowid == null ? null : Number(result.lastInsertRowid),
  };
}

export async function withTransaction(work) {
  await ensureDb();
  const transaction = await getDb().transaction('write');
  try {
    const result = await work(transaction);
    await transaction.commit();
    return result;
  } catch (error) {
    try { await transaction.rollback(); } catch { /* ignore */ }
    throw error;
  } finally {
    try { transaction.close(); } catch { /* ignore */ }
  }
}

export async function getSettings() {
  const rows = await dbAll('SELECT key, value FROM settings');
  return Object.fromEntries(rows.map((row) => [row.key, row.value]));
}

export async function getPublicInfo() {
  const settings = await getSettings();
  return {
    store_name: settings.store_name || 'LaundryKu',
    tagline: settings.tagline || '',
    address: settings.address || '',
    phone: settings.phone || '',
  };
}

export { DEFAULT_SETTINGS };
