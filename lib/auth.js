import crypto from 'node:crypto';
import { cookies } from 'next/headers';
import { dbGet, dbRun } from './db';
import { sha256 } from './password';
import { nowLocal } from './utils';

export const SESSION_COOKIE = 'laundry_session';
export const SESSION_TTL_SECONDS = 12 * 60 * 60;

export function publicUser(row) {
  if (!row) return null;
  return {
    id: Number(row.id),
    name: row.name,
    username: row.username,
    role: row.role,
    active: Boolean(row.active),
    created_at: row.created_at,
  };
}

export function cookieOptions() {
  return {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    secure: process.env.VERCEL === '1' || process.env.COOKIE_SECURE === 'true',
    maxAge: SESSION_TTL_SECONDS,
  };
}

export async function createSession(userId) {
  const token = crypto.randomBytes(32).toString('hex');
  const tokenHash = sha256(token);
  const expiresAt = Date.now() + SESSION_TTL_SECONDS * 1000;
  await dbRun('DELETE FROM sessions WHERE expires_at < ?', [Date.now()]);
  await dbRun(
    'INSERT INTO sessions (token_hash, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)',
    [tokenHash, userId, expiresAt, nowLocal()]
  );
  return { token, tokenHash };
}

export async function getSessionTokenHash() {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  return token ? sha256(token) : null;
}

export async function getSessionUser() {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const row = await dbGet(`
    SELECT u.id, u.name, u.username, u.role, u.active, u.created_at
    FROM sessions s
    JOIN users u ON u.id = s.user_id
    WHERE s.token_hash = ? AND s.expires_at > ?
  `, [sha256(token), Date.now()]);
  if (!row || !row.active) return null;
  return publicUser(row);
}

export async function deleteSessionByTokenHash(tokenHash) {
  if (!tokenHash) return;
  await dbRun('DELETE FROM sessions WHERE token_hash = ?', [tokenHash]);
}

export async function deleteUserSessions(userId, exceptTokenHash = null) {
  if (exceptTokenHash) {
    await dbRun('DELETE FROM sessions WHERE user_id = ? AND token_hash <> ?', [userId, exceptTokenHash]);
  } else {
    await dbRun('DELETE FROM sessions WHERE user_id = ?', [userId]);
  }
}
