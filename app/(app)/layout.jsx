import { redirect } from 'next/navigation';
import { getSessionUser } from '@/lib/auth';
import { getSettings } from '@/lib/db';
import AppShell from '@/components/AppShell';

export const dynamic = 'force-dynamic';

export default async function ProtectedLayout({ children }) {
  const user = await getSessionUser();
  if (!user) redirect('/login');
  const settings = await getSettings();
  return <AppShell user={user} settings={settings}>{children}</AppShell>;
}
