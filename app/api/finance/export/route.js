import { getSettings } from '@/lib/db';
import { withAdmin } from '@/lib/api';
import { getFinanceData } from '@/lib/finance';
import { assertMonth, currentMonthLocal, escapeCsv, MONTH_LONG } from '@/lib/utils';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = withAdmin(async (request) => {
  const params = new URL(request.url).searchParams;
  const month = assertMonth(params.get('month') || currentMonthLocal(), 'Bulan laporan');
  const data = await getFinanceData(month);
  const settings = await getSettings();
  const [year, monthNumber] = month.split('-').map(Number);
  const rows = [];

  rows.push([`Laporan Keuangan ${settings.store_name || 'Laundry'}`]);
  rows.push([`Periode: ${MONTH_LONG[monthNumber - 1]} ${year}`]);
  rows.push([]);
  rows.push(['RINGKASAN', 'JUMLAH']);
  rows.push(['Pemasukan', data.income.total]);
  rows.push(['Pengeluaran operasional', data.expense.total]);
  rows.push(['Gaji dibayar', data.payroll.total]);
  rows.push(['Laba bersih', data.net]);
  rows.push(['Piutang berjalan (semua periode)', data.receivable.total]);
  rows.push([]);
  rows.push(['PEMASUKAN']);
  rows.push(['Tanggal', 'Kode order', 'Pelanggan', 'Metode', 'Jumlah']);
  for (const payment of data.payments) {
    rows.push([payment.paid_at, payment.code, payment.customer_name, payment.method, payment.amount]);
  }
  rows.push([]);
  rows.push(['PENGELUARAN OPERASIONAL']);
  rows.push(['Tanggal', 'Kategori', 'Keterangan', 'Jumlah']);
  for (const expense of data.expenses) {
    rows.push([expense.date, expense.category, expense.description, expense.amount]);
  }
  rows.push([]);
  rows.push(['GAJI DIBAYAR']);
  rows.push(['Tanggal bayar', 'Karyawan', 'Jabatan', 'Periode', 'Total']);
  for (const payroll of data.payrolls) {
    rows.push([payroll.paid_at || '-', payroll.employee_name, payroll.position, payroll.period, payroll.total]);
  }

  const csv = `\ufeff${rows.map((row) => row.map(escapeCsv).join(';')).join('\r\n')}`;
  return new Response(csv, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="laporan-keuangan-${month}.csv"`,
    },
  });
});
