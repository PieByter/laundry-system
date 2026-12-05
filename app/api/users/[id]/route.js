import { NextResponse } from 'next/server';
import { dbGet, dbRun } from '@/lib/db';
import { readBody, routeParams, withAdmin } from '@/lib/api';
import { deleteUserSessions } from '@/lib/auth';
import { cleanString, HttpError, parseId } from '@/lib/utils';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function roleValue(value) {
  const role = String(value || '');
  if (!['admin', 'kasir'].includes(role)) throw new HttpError(400, 'Role pengguna tidak valid.');
  return role;
}

async function activeAdminCount(excludeId = null) {
  const row = excludeId
    ? await dbGet("SELECT COUNT(*) AS total FROM users WHERE role = 'admin' AND active = 1 AND id <> ?", [excludeId])
    : await dbGet("SELECT COUNT(*) AS total FROM users WHERE role = 'admin' AND active = 1");
  return Number(row.total);
}

export const PUT = withAdmin(async (request, context, currentUser) => {
  const { id: rawId } = await routeParams(context);
  const id = parseId(rawId);
  const body = await readBody(request);
  const user = await dbGet('SELECT * FROM users WHERE id = ?', [id]);
  if (!user) throw new HttpError(404, 'Pengguna tidak ditemukan.');
  const name = cleanString(body.name, 'Nama pengguna', { min: 2, max: 100 });
  const role = roleValue(body.role);
  const active = body.active === false || body.active === 0 || body.active === '0' ? 0 : 1;

  if (id === currentUser.id && (role !== 'admin' || !active)) {
    throw new HttpError(400, 'Anda tidak bisa menurunkan role atau menonaktifkan akun sendiri.');
  }
  if (user.role === 'admin' && Number(user.active) && (role !== 'admin' || !active)) {
    if ((await activeAdminCount(id)) === 0) {
      throw new HttpError(400, 'Harus ada minimal satu admin aktif.');
    }
  }

  await dbRun('UPDATE users SET name = ?, role = ?, active = ? WHERE id = ?', [name, role, active, id]);
  if (!active || role !== user.role) await deleteUserSessions(id);
  const updated = await dbGet('SELECT id, name, username, role, active, created_at FROM users WHERE id = ?', [id]);
  return NextResponse.json({ user: updated });
});
