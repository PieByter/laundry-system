import SettingsPage from '@/components/pages/SettingsPage';
import { requirePageAdmin } from '@/lib/page-auth';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Pengaturan' };

export default async function Page() {
  await requirePageAdmin();
  return <SettingsPage />;
}
