import { NextResponse } from 'next/server';
import { dbGet, dbRun } from '@/lib/db';
import { hashPassword, verifyPassword } from '@/lib/password';
import { deleteUserSessions, getSessionTokenHash } from '@/lib/auth';
import { handle, readBody, withAuth } from '@/lib/api';
import { cleanString, HttpError } from '@/lib/utils';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const POST = withAuth(async (request, context, sessionUser) => {
  const body = await readBody(request);
  const current = cleanString(body.current_password, 'Password saat ini', { min: 1, max: 200 });
  const next = cleanString(body.new_password, 'Password baru', { min: 6, max: 200 });
  const confirm = String(body.confirm_password || '');
  if (next !== confirm) throw new HttpError(400, 'Konfirmasi password baru tidak cocok.');

  const user = await dbGet('SELECT password_hash FROM users WHERE id = ?', [sessionUser.id]);
  if (!user || !verifyPassword(current, user.password_hash)) {
    throw new HttpError(400, 'Password saat ini salah.');
  }
  if (verifyPassword(next, user.password_hash)) {
    throw new HttpError(400, 'Password baru harus berbeda dari password lama.');
  }

  await dbRun('UPDATE users SET password_hash = ? WHERE id = ?', [hashPassword(next), sessionUser.id]);
  const tokenHash = await getSessionTokenHash();
  await deleteUserSessions(sessionUser.id, tokenHash);
  return NextResponse.json({ ok: true, message: 'Password berhasil diperbarui.' });
});
