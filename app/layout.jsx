import './globals.css';
import AppProviders from '@/components/Providers';

export const metadata = {
  title: {
    default: 'Laundry POS',
    template: '%s · Laundry POS',
  },
  description: 'Sistem kasir dan manajemen laundry: pelanggan, paket, transaksi, keuangan, dan penggajian.',
};

export const viewport = {
  themeColor: '#0b2b2e',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({ children }) {
  return (
    <html lang="id">
      <body>
        <AppProviders>{children}</AppProviders>
        <div id="print-root" />
      </body>
    </html>
  );
}
