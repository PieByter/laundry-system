'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useApi } from '@/lib/client/useApi';
import { useSession } from '@/components/AppShell';
import { BarChart, EmptyState, ErrorBlock, LoadingBlock, PaymentBadge, StatCard, StatusBadge } from '@/components/ui';
import OrderDetailModal from '@/components/OrderDetailModal';
import Icon from '@/components/Icon';
import {
  fmtDateTime,
  fmtNumber,
  fmtRp,
  fmtWeight,
  greeting,
  greetingName,
} from '@/lib/format';

export default function DashboardPage() {
  const { user } = useSession();
  const { data, loading, error, reload } = useApi('/dashboard');
  const [selectedOrder, setSelectedOrder] = useState(null);

  if (loading && !data) return <LoadingBlock label="Menyiapkan dashboard..." />;
  if (error && !data) return <ErrorBlock message={error} onRetry={reload} />;
  if (!data) return null;

  const isAdmin = user.role === 'admin';
  const ready = Number(data.today.ready) || 0;
  const name = greetingName(user.name);

  const cards = isAdmin ? [
    <StatCard
      key="income"
      label="Pemasukan bulan ini"
      value={fmtRp(data.admin.income_month)}
      iconName="trending-up"
      tone="teal"
      note={<><strong>{fmtNumber(data.admin.income_count, 0)}</strong> pembayaran · {fmtNumber(data.admin.orders_month, 0)} order</>}
    />,
    <StatCard
      key="expense"
      label="Pengeluaran bulan ini"
      value={fmtRp(Number(data.admin.expense_month) + Number(data.admin.payroll_month))}
      iconName="wallet"
      tone="amber"
      note={<>Operasional {fmtRp(data.admin.expense_month)} · gaji {fmtRp(data.admin.payroll_month)}</>}
    />,
    <StatCard
      key="net"
      label="Laba bersih bulan ini"
      value={fmtRp(data.admin.net_month)}
      iconName="banknote"
      tone="violet"
      note="Pemasukan − operasional − gaji"
      valueClass={`sm ${data.admin.net_month < 0 ? 'negative' : ''}`.trim()}
    />,
    <StatCard
      key="receivable"
      label="Piutang berjalan"
      value={fmtRp(data.admin.receivable)}
      iconName="receipt"
      tone="rose"
      note={<><strong>{fmtNumber(data.admin.receivable_count, 0)}</strong> order belum lunas</>}
      href="/orders?payment=unpaid"
    />,
  ] : [
    <StatCard
      key="orders"
      label="Order hari ini"
      value={fmtNumber(data.today.orders, 0)}
      iconName="cart"
      tone="blue"
      note={`${fmtWeight(data.today.weight)} cucian masuk`}
    />,
    <StatCard
      key="weight"
      label="Cucian hari ini"
      value={fmtWeight(data.today.weight)}
      iconName="scale"
      tone="teal"
      note="Total berat order baru"
    />,
    <StatCard
      key="ready"
      label="Siap diambil"
      value={fmtNumber(ready, 0)}
      iconName="clock"
      tone="amber"
      note="Menunggu diambil pelanggan"
      href="/orders?status=siap"
    />,
    <StatCard
      key="unpaid"
      label="Belum dibayar"
      value={fmtNumber(data.today.unpaid_count, 0)}
      iconName="receipt"
      tone="rose"
      note="Cek pembayaran di transaksi"
      href="/orders?payment=unpaid"
    />,
  ];

  const statusItems = [
    { key: 'baru', label: 'Baru masuk', tone: 'amber' },
    { key: 'proses', label: 'Sedang diproses', tone: 'blue' },
    { key: 'siap', label: 'Siap diambil', tone: 'teal' },
    { key: 'selesai', label: 'Selesai', tone: 'green' },
  ];
  const totalStatus = statusItems.reduce((sum, item) => sum + (Number(data.status_counts[item.key]) || 0), 0);

  return (
    <>
      <section className="welcome-banner">
        <div className="welcome-copy">
          <span className="eyebrow eyebrow-light">{isAdmin ? 'Ringkasan bisnis' : 'Siap melayani hari ini'}</span>
          <h2>{greeting()}, {name} 👋</h2>
          <p>
            {isAdmin
              ? 'Semua pesanan, pelanggan, dan laporan keuangan laundry Anda ada dalam satu tempat. Pantau performa bisnis hari ini.'
              : 'Catat cucian baru, perbarui status, dan kabari pelanggan lewat WhatsApp tanpa ribet.'}
          </p>
          <div className="welcome-actions">
            <Link className="btn btn-light btn-sm" href="/pos"><Icon name="plus" /> Order baru</Link>
            <Link className="btn btn-outline-light btn-sm" href="/orders"><Icon name="receipt" /> Lihat transaksi</Link>
            {isAdmin ? <Link className="btn btn-outline-light btn-sm" href="/finance"><Icon name="wallet" /> Keuangan</Link> : null}
          </div>
          <div className="welcome-status">
            <span className="dot" />
            {ready > 0 ? `${fmtNumber(ready, 0)} cucian siap diambil` : 'Belum ada cucian yang siap diambil'}
          </div>
        </div>
        <div className="banner-art" aria-hidden="true">
          <div className="banner-art-ring" />
          <Icon name="washer" size={90} strokeWidth={1.1} className="banner-washer" />
          <span className="banner-bubble b1" />
          <span className="banner-bubble b2" />
          <span className="banner-bubble b3" />
        </div>
      </section>

      <div className="stats-grid">{cards}</div>

      <div className="dashboard-grid">
        <div className="card">
          <div className="card-head">
            <div>
              <h3>{isAdmin ? 'Arus kas 6 bulan' : 'Aktivitas 7 hari'}</h3>
              <p>{isAdmin ? 'Pemasukan dibanding pengeluaran + gaji' : 'Jumlah order yang masuk per hari'}</p>
            </div>
          </div>
          <div className="card-body tight">
            {isAdmin ? (
              <BarChart
                labels={data.chart.labels}
                series={[
                  { label: 'Pemasukan', values: data.chart.income },
                  { label: 'Pengeluaran', values: data.chart.expense, className: 'expense' },
                ]}
              />
            ) : (
              <BarChart
                labels={data.chart.labels}
                series={[{ label: 'Order', values: data.chart.orders }]}
                mode="count"
              />
            )}
          </div>
        </div>

        <div className="card">
          <div className="card-head">
            <div><h3>Status cucian</h3><p>Order aktif saat ini</p></div>
            <Link className="link-arrow" href="/orders">Semua <Icon name="arrow-right" size={14} /></Link>
          </div>
          <div className="card-body">
            <div className="status-list">
              {statusItems.map((item) => {
                const count = Number(data.status_counts[item.key]) || 0;
                const percent = totalStatus > 0 ? Math.round((count / totalStatus) * 100) : 0;
                return (
                  <div className="status-row" key={item.key}>
                    <div className="status-row-top">
                      <span className="status-name"><span className={`status-dot ${item.tone}`} />{item.label}</span>
                      <span className="status-count">{fmtNumber(count, 0)}</span>
                    </div>
                    <div className="status-track"><div className={`status-fill ${item.tone}`} style={{ width: `${percent}%` }} /></div>
                  </div>
                );
              })}
            </div>
          </div>
          <div className="card-footer">
            <Link className="link-arrow" href="/orders?status=siap">Lihat yang siap diambil <Icon name="arrow-right" size={14} /></Link>
          </div>
        </div>
      </div>

      <div className="card">
        <div className="card-head">
          <div><h3>Transaksi terbaru</h3><p>6 order terakhir yang masuk</p></div>
          <Link className="link-arrow" href="/orders">Lihat semua <Icon name="arrow-right" size={14} /></Link>
        </div>
        {data.recent.length ? (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Transaksi</th><th>Pelanggan</th><th>Layanan</th><th className="num">Total</th><th>Status</th><th />
                </tr>
              </thead>
              <tbody>
                {data.recent.map((order) => (
                  <tr key={order.id}>
                    <td>
                      <div className="cell-main"><span className="code-chip">{order.code}</span></div>
                      <div className="cell-sub">{fmtDateTime(order.created_at)}</div>
                    </td>
                    <td>
                      <div className="cell-main">{order.customer_name}</div>
                      <div className="cell-sub">{order.customer_phone}</div>
                    </td>
                    <td>
                      <div className="cell-sub" style={{ margin: 0, maxWidth: 230, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={order.item_summary}>
                        {order.item_summary || '—'}
                      </div>
                    </td>
                    <td className="num">
                      <div className="cell-main">{fmtRp(order.total)}</div>
                      <div className="cell-sub"><PaymentBadge status={order.payment_status} /></div>
                    </td>
                    <td><StatusBadge status={order.status} /></td>
                    <td className="actions">
                      <button className="icon-action" type="button" title="Lihat detail" onClick={() => setSelectedOrder(order.id)}>
                        <Icon name="arrow-right" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState
            title="Belum ada transaksi"
            description="Transaksi pertama akan muncul di sini setelah Anda membuat order."
            action={<Link className="btn btn-primary" href="/pos"><Icon name="plus" /> Buat order</Link>}
          />
        )}
      </div>

      {selectedOrder ? (
        <OrderDetailModal orderId={selectedOrder} onClose={() => setSelectedOrder(null)} onChanged={reload} />
      ) : null}
    </>
  );
}
