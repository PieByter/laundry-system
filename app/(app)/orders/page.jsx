import OrdersPage from '@/components/pages/OrdersPage';

export const metadata = { title: 'Transaksi' };

export default async function Page({ searchParams }) {
  const params = await searchParams;
  const allowedStatus = ['all', 'baru', 'proses', 'siap', 'selesai', 'batal'];
  const allowedPayment = ['all', 'unpaid', 'paid', 'partial'];
  const status = allowedStatus.includes(params?.status) ? params.status : 'all';
  const payment = allowedPayment.includes(params?.payment) ? params.payment : 'all';
  return <OrdersPage initialStatus={status} initialPayment={payment} />;
}
