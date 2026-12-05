import { NextResponse } from 'next/server';
import { dbAll, dbGet, dbRun } from '@/lib/db';
import { readBody, withAdmin } from '@/lib/api';
import { hashPassword } from '@/lib/password';
import { deleteUserSessions } from '@/lib/auth';
import { cleanString, HttpError, intValue, nowLocal, parseId } from '@/lib/utils';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function roleValue(value) {
  const role = String(value || '');
  if (!['admin', 'kasir'].includes(role)) throw new HttpError(400, 'Role pengguna tidak valid.');
  return role;
}

function passwordValue(value) {
  return cleanString(value, 'Password', { min: 6, max: 200 });
}

async function activeAdminCount(excludeId = null) {
  if (excludeId) {
    const row = await dbGet("SELECT COUNT(*) AS total FROM users WHERE role = 'admin' AND active = 1 AND id <> ?", [excludeId]);
    return Number(row.total);
  }
  const row = await dbGet("SELECT COUNT(*) AS total FROM users WHERE role = 'admin' AND active = 1");
  return Number(row.total);
}

export const GET = withAdmin(async () => {
  const users = await dbAll(`
    SELECT id, name, username, role, active, created_at FROM users
    ORDER BY active DESC, role ASC, name COLLATE NOCASE ASC
  `);
  return NextResponse.json({ users: users.map((user) => ({ ...user, active: Number(user.active) })) });
});

export const POST = withAdmin(async (request) => {
  const body = await readBody(request);
  const name = cleanString(body.name, 'Nama pengguna', { min: 2, max: 100 });
  const username = cleanString(body.username, 'Username', { min: 3, max: 30 }).toLowerCase();
  if (!/^[a-z0-9._-]+$/.test(username)) {
    throw new HttpError(400, 'Username hanya boleh berisi huruf, angka, titik, garis bawah, atau tanda hubung.');
  }
  const role = roleValue(body.role);
  const password = passwordValue(body.password);
  const existing = await dbGet('SELECT id FROM users WHERE username = ? COLLATE NOCASE', [username]);
  if (existing) throw new HttpError(400, 'Username sudah dipakai.');
  const info = await dbRun(`
    INSERT INTO users (name, username, password_hash, role, active, created_at)
    VALUES (?, ?, ?, ?, 1, ?)
  `, [name, username, hashPassword(password), role, nowLocal()]);
  const user = await dbGet('SELECT id, name, username, role, active, created_at FROM users WHERE id = ?', [info.lastInsertRowid]);
  return NextResponse.json({ user }, { status: 201 });
});
