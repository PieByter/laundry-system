import { NextResponse } from 'next/server';
import { withAdmin } from '@/lib/api';
import { getFinanceData } from '@/lib/finance';
import { assertMonth, currentMonthLocal } from '@/lib/utils';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = withAdmin(async (request) => {
  const params = new URL(request.url).searchParams;
  const month = assertMonth(params.get('month') || currentMonthLocal(), 'Bulan laporan');
  return NextResponse.json(await getFinanceData(month));
});
