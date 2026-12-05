import { NextResponse } from 'next/server';
import { dbGet, dbRun } from '@/lib/db';
import { verifyPassword, hashPassword } from '@/lib/password';
import {
  SESSION_COOKIE,
  cookieOptions,
  createSession,
  deleteSessionByTokenHash,
  deleteUserSessions,
  getSessionTokenHash,
  getSessionUser,
  publicUser,
} from '@/lib/auth';
import { handle, withAuth, readBody } from '@/lib/api';
import { cleanString, HttpError, nowLocal } from '@/lib/utils';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const failures = new Map();
const MAX_FAILURES = 5;
const WINDOW_MS = 5 * 60 * 1000;
const LOCK_MS = 60 * 1000;

function throttled(key) {
  const entry = failures.get(key);
  if (!entry) return 0;
  const now = Date.now();
  if (entry.lockedUntil && entry.lockedUntil > now) {
    return Math.ceil((entry.lockedUntil - now) / 1000);
  }
  if (now - entry.first > WINDOW_MS) {
    failures.delete(key);
  }
  return 0;
}

function recordFailure(key) {
  const now = Date.now();
  let entry = failures.get(key);
  if (!entry || now - entry.first > WINDOW_MS) entry = { first: now, count: 0, lockedUntil: 0 };
  entry.count += 1;
  if (entry.count >= MAX_FAILURES) {
    entry.lockedUntil = now + LOCK_MS;
    entry.count = 0;
    entry.first = now;
  }
  failures.set(key, entry);
}

export const POST = handle(async (request) => {
  const body = await readBody(request);
  const username = cleanString(body.username, 'Username', { min: 2, max: 40 }).toLowerCase();
  const password = cleanString(body.password, 'Password', { min: 1, max: 200 });
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'local';
  const key = `${ip}|${username}`;
  const retryAfter = throttled(key);
  if (retryAfter) {
    return NextResponse.json({ error: `Terlalu banyak percobaan masuk. Coba lagi dalam ${retryAfter} detik.` }, { status: 429 });
  }

  const user = await dbGet('SELECT * FROM users WHERE username = ? COLLATE NOCASE', [username]);
  if (!user || !user.active || !verifyPassword(password, user.password_hash)) {
    recordFailure(key);
    throw new HttpError(401, 'Username atau password salah.');
  }

  failures.delete(key);
  const session = await createSession(Number(user.id));
  const response = NextResponse.json({ user: publicUser(user) });
  response.cookies.set(SESSION_COOKIE, session.token, cookieOptions());
  return response;
});

export const DELETE = handle(async () => {
  const tokenHash = await getSessionTokenHash();
  await deleteSessionByTokenHash(tokenHash);
  const response = NextResponse.json({ ok: true });
  response.cookies.set(SESSION_COOKIE, '', { ...cookieOptions(), maxAge: 0 });
  return response;
});
