'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useApi, useDebounce } from '@/lib/client/useApi';
import {
  EmptyState,
  ErrorBlock,
  LoadingBlock,
  PageHeader,
  PaymentBadge,
  StatusBadge,
} from '@/components/ui';
import OrderDetailModal from '@/components/OrderDetailModal';
import Icon from '@/components/Icon';
import { fmtDateTime, fmtNumber, fmtRp, fmtWeight } from '@/lib/format';

const STATUS_TABS = [
  { key: 'all', label: 'Semua' },
  { key: 'baru', label: 'Baru' },
  { key: 'proses', label: 'Diproses' },
  { key: 'siap', label: 'Siap Diambil' },
  { key: 'selesai', label: 'Selesai' },
  { key: 'batal', label: 'Dibatalkan' },
];

const PAYMENT_OPTIONS = [
  { value: 'all', label: 'Semua pembayaran' },
  { value: 'unpaid', label: 'Belum lunas' },
  { value: 'paid', label: 'Sudah lunas' },
  { value: 'partial', label: 'Dibayar sebagian' },
];

export default function OrdersPage({ initialStatus = 'all', initialPayment = 'all' }) {
  const [status, setStatus] = useState(initialStatus);
  const [payment, setPayment] = useState(initialPayment);
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 350);
  const [selectedOrder, setSelectedOrder] = useState(null);

  useEffect(() => {
    setStatus(initialStatus);
    setPayment(initialPayment);
    setSearch('');
  }, [initialStatus, initialPayment]);

  const params = new URLSearchParams();
  if (status !== 'all') params.set('status', status);
  if (payment !== 'all') params.set('payment', payment);
  if (debouncedSearch.trim()) params.set('q', debouncedSearch.trim());
  const { data, loading, error, reload } = useApi(`/orders?${params.toString()}`);

  const orders = data?.orders || [];
  const filtersActive = status !== 'all' || payment !== 'all' || search.trim() !== '';

  function resetFilters() {
    setStatus('all');
    setPayment('all');
    setSearch('');
  }

  return (
    <>
      <PageHeader
        title="Transaksi"
        subtitle="Pantau status cucian, pembayaran, dan riwayat semua order."
        actions={<Link className="btn btn-primary" href="/pos"><Icon name="plus" /> Order Baru</Link>}
      />

      <div className="card">
        <div className="filter-bar">
          <div className="tabs">
            {STATUS_TABS.map((tab) => (
              <button
                className={`tab ${status === tab.key ? 'active' : ''}`.trim()}
                type="button"
                key={tab.key}
                onClick={() => setStatus(tab.key)}
              >
                {tab.label}
              </button>
            ))}
          </div>
          <div className="toolbar-right">
            <div className="search-box">
              <Icon name="search" size={16} />
              <input
                className="input"
                type="search"
                placeholder="Cari kode, nama, HP, alamat..."
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
            </div>
            <select className="select select-sm" value={payment} onChange={(event) => setPayment(event.target.value)}>
              {PAYMENT_OPTIONS.map((option) => <option value={option.value} key={option.value}>{option.label}</option>)}
            </select>
            <span className="filter-count">{data ? `${fmtNumber(orders.length, 0)} transaksi` : ''}</span>
          </div>
        </div>

        {loading && !data ? (
          <LoadingBlock label="Memuat transaksi..." />
        ) : error && !data ? (
          <ErrorBlock message={error} onRetry={reload} />
        ) : orders.length ? (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Transaksi</th><th>Pelanggan</th><th>Layanan</th><th className="num">Total</th><th>Status</th><th>Pembayaran</th><th />
                </tr>
              </thead>
              <tbody>
                {orders.map((order) => (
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
                      <div className="cell-sub">{Number(order.weight_kg) > 0 ? fmtWeight(order.weight_kg) : 'Tanpa kiloan'}</div>
                    </td>
                    <td className="num">
                      <div className="cell-main">{fmtRp(order.total)}</div>
                      <div className="cell-sub">Dibayar {fmtRp(order.paid_amount)}</div>
                    </td>
                    <td><StatusBadge status={order.status} /></td>
                    <td><PaymentBadge status={order.payment_status} /></td>
                    <td className="actions">
                      <button className="btn btn-sm" type="button" onClick={() => setSelectedOrder(order.id)}>Detail</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState
            iconName="receipt"
            title="Tidak ada transaksi"
            description={filtersActive ? 'Belum ada transaksi yang cocok dengan filter ini.' : 'Transaksi baru akan muncul di sini.'}
            action={filtersActive ? (
              <button className="btn" type="button" onClick={resetFilters}><Icon name="refresh" /> Reset filter</button>
            ) : (
              <Link className="btn btn-primary" href="/pos"><Icon name="plus" /> Buat order</Link>
            )}
          />
        )}
      </div>

      {selectedOrder ? (
        <OrderDetailModal orderId={selectedOrder} onClose={() => setSelectedOrder(null)} onChanged={reload} />
      ) : null}
    </>
  );
}
