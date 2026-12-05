import { NextResponse } from 'next/server';
import { getPublicInfo } from '@/lib/db';
import { handle } from '@/lib/api';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = handle(async () => {
  const info = await getPublicInfo();
  return NextResponse.json(info);
});
