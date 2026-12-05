import { NextResponse } from 'next/server';
import { handle } from '@/lib/api';
import { getSessionUser } from '@/lib/auth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = handle(async () => {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Sesi berakhir. Silakan masuk kembali.' }, { status: 401 });
  return NextResponse.json({ user });
});
