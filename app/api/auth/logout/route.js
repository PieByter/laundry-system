import { NextResponse } from 'next/server';
import { handle } from '@/lib/api';
import { SESSION_COOKIE, cookieOptions, deleteSessionByTokenHash, getSessionTokenHash } from '@/lib/auth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const POST = handle(async () => {
  const tokenHash = await getSessionTokenHash();
  await deleteSessionByTokenHash(tokenHash);
  const response = NextResponse.json({ ok: true });
  response.cookies.set(SESSION_COOKIE, '', { ...cookieOptions(), maxAge: 0 });
  return response;
});
