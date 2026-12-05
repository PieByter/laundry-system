import { redirect } from 'next/navigation';
import { getSessionUser } from '@/lib/auth';
import { getPublicInfo } from '@/lib/db';
import LoginView from '@/components/LoginView';

export const dynamic = 'force-dynamic';

export const metadata = { title: 'Masuk' };

const DEFAULT_INFO = {
  store_name: 'LaundryKu',
  tagline: 'Bersih, wangi, tepat waktu.',
  address: '',
  phone: '',
};

export default async function LoginPage() {
  const user = await getSessionUser().catch(() => null);
  if (user) redirect('/dashboard');

  let info = DEFAULT_INFO;
  let dbError = '';
  try {
    info = await getPublicInfo();
  } catch (error) {
    console.error('[login]', error);
    const message = String(error?.message || '');
    dbError = message.includes('SEED_ADMIN_PASSWORD')
      ? message
      : 'Database belum terhubung. Periksa pengaturan TURSO_DATABASE_URL dan TURSO_AUTH_TOKEN, lalu coba lagi.';
  }

  return <LoginView info={info} dbError={dbError} />;
}
