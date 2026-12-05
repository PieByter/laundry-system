import { NextResponse } from 'next/server';
import { dbGet, dbRun } from '@/lib/db';
import { readBody, routeParams, withAdmin } from '@/lib/api';
import { deleteUserSessions } from '@/lib/auth';
import { hashPassword } from '@/lib/password';
import { cleanString, HttpError, parseId } from '@/lib/utils';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const POST = withAdmin(async (request, context) => {
  const { id: rawId } = await routeParams(context);
  const id = parseId(rawId);
  const body = await readBody(request);
  const user = await dbGet('SELECT id, name FROM users WHERE id = ?', [id]);
  if (!user) throw new HttpError(404, 'Pengguna tidak ditemukan.');
  const password = cleanString(body.password, 'Password', { min: 6, max: 200 });
  await dbRun('UPDATE users SET password_hash = ? WHERE id = ?', [hashPassword(password), id]);
  await deleteUserSessions(id);
  return NextResponse.json({ ok: true, message: `Password ${user.name} berhasil diatur ulang.` });
});
