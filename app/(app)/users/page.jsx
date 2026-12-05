import UsersPage from '@/components/pages/UsersPage';
import { requirePageAdmin } from '@/lib/page-auth';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Pengguna' };

export default async function Page() {
  await requirePageAdmin();
  return <UsersPage />;
}
