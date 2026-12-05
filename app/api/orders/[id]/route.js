import { NextResponse } from 'next/server';
import { withAuth, routeParams } from '@/lib/api';
import { getOrderDetail } from '@/lib/order-service';
import { HttpError, parseId } from '@/lib/utils';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = withAuth(async (request, context) => {
  const { id: rawId } = await routeParams(context);
  const order = await getOrderDetail(parseId(rawId));
  if (!order) throw new HttpError(404, 'Transaksi tidak ditemukan.');
  return NextResponse.json({ order });
});
