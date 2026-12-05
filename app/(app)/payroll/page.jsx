import PayrollPage from '@/components/pages/PayrollPage';
import { requirePageAdmin } from '@/lib/page-auth';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Gaji & Karyawan' };

export default async function Page() {
  await requirePageAdmin();
  return <PayrollPage />;
}
