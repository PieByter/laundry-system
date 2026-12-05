import FinancePage from '@/components/pages/FinancePage';
import { requirePageAdmin } from '@/lib/page-auth';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Keuangan' };

export default async function Page() {
  await requirePageAdmin();
  return <FinancePage />;
}
