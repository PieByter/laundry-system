'use client';

import { useEffect, useState } from 'react';
import { useApi } from '@/lib/client/useApi';
import { useSession } from '@/components/AppShell';
import { useConfirm, useToast } from '@/components/Providers';
import {
  Avatar,
  EmptyState,
  ErrorBlock,
  LoadingBlock,
  PageHeader,
  PaymentBadge,
  StatusBadge,
} from '@/components/ui';
import CustomerFormModal from '@/components/CustomerFormModal';
import OrderDetailModal from '@/components/OrderDetailModal';
import Modal from '@/components/Modal';
import Icon from '@/components/Icon';
import { apiFetch } from '@/lib/client/api';
import { openWhatsAppChat } from '@/lib/client/whatsapp';
import {
  fmtDate,
  fmtDateTime,
  fmtNumber,
  fmtRp,
  normalizePhone,
} from '@/lib/format';

export default function CustomersPage() {
  const { user } = useSession();
  const toast = useToast();
  const confirm = useConfirm();
  const { data, loading, error, reload } = useApi('/customers');
  const [search, setSearch] = useState('');
  const [formCustomer, setFormCustomer] = useState(undefined);
  const [detailId, setDetailId] = useState(null);

  const customers = data?.customers || [];
  const term = search.trim().toLowerCase();
  const filtered = customers.filter((customer) => !term
    || customer.name.toLowerCase().includes(term)
    || customer.phone.toLowerCase().includes(term)
    || customer.address.toLowerCase().includes(term));

  function chat(phone) {
    if (!openWhatsAppChat(phone)) toast('Nomor telepon pelanggan tidak valid.', 'error');
  }

  async function remove(customer) {
    const confirmed = await confirm({
      title: 'Hapus pelanggan?',
      message: <>Pelanggan <strong>{customer.name}</strong> akan dihapus permanen. Pelanggan yang sudah memiliki transaksi tidak dapat dihapus.</>,
      confirmText: 'Ya, hapus',
      danger: true,
    });
    if (!confirmed) return;
    try {
      await apiFetch(`/customers/${customer.id}`, { method: 'DELETE' });
      toast('Pelanggan berhasil dihapus.');
      reload();
    } catch (deleteError) {
      toast(deleteError.message, 'error');
    }
  }

  return (
    <>
      <PageHeader
        title="Pelanggan"
        subtitle="Simpan nama, nomor telepon, dan alamat pelanggan agar mudah dihubungi."
        actions={<button className="btn btn-primary" type="button" onClick={() => setFormCustomer(null)}><Icon name="user-plus" /> Pelanggan Baru</button>}
      />

      <div className="card">
        <div className="filter-bar">
          <div>
            <div className="cell-main">Daftar pelanggan</div>
            <div className="cell-sub">{fmtNumber(customers.length, 0)} pelanggan terdaftar</div>
          </div>
          <div className="toolbar-right">
            <div className="search-box">
              <Icon name="search" size={16} />
              <input className="input" type="search" placeholder="Cari nama, HP, atau alamat..." value={search} onChange={(event) => setSearch(event.target.value)} />
            </div>
          </div>
        </div>

        {loading && !data ? (
          <LoadingBlock label="Memuat pelanggan..." />
        ) : error && !data ? (
          <ErrorBlock message={error} onRetry={reload} />
        ) : filtered.length ? (
          <div className="table-wrap">
            <table className="data-table customer-table">
              <thead>
                <tr>
                  <th>Pelanggan</th><th>Kontak &amp; alamat</th><th className="num">Order</th><th className="num">Total belanja</th><th>Terakhir order</th><th />
                </tr>
              </thead>
              <tbody>
                {filtered.map((customer) => (
                  <tr key={customer.id}>
                    <td>
                      <div className="cell-flex">
                        <Avatar id={customer.id} name={customer.name} />
                        <div>
                          <div className="cell-main">{customer.name}</div>
                          <div className="cell-sub">{customer.notes || 'Pelanggan laundry'}</div>
                        </div>
                      </div>
                    </td>
                    <td>
                      <div className="customer-contact">
                        <span><Icon name="phone" size={11} /> {customer.phone}</span>
                        <span title={customer.address}><Icon name="pin" size={11} /> {customer.address}</span>
                      </div>
                    </td>
                    <td className="num"><span className="cell-main">{fmtNumber(customer.order_count, 0)}</span></td>
                    <td className="num"><span className="cell-main">{fmtRp(customer.total_spent)}</span></td>
                    <td><span className="cell-sub" style={{ margin: 0 }}>{customer.last_order_at ? fmtDate(customer.last_order_at) : 'Belum pernah'}</span></td>
                    <td className="actions">
                      <div className="row-actions">
                        <button className="icon-action" type="button" title="Lihat detail" onClick={() => setDetailId(customer.id)}><Icon name="arrow-right" /></button>
                        <button className="icon-action" type="button" title="Edit" onClick={() => setFormCustomer(customer)}><Icon name="edit" /></button>
                        <button className="icon-action" type="button" title="Chat WhatsApp" onClick={() => chat(customer.phone)}><Icon name="chat" /></button>
                        {user.role === 'admin' ? (
                          <button className="icon-action danger" type="button" title="Hapus" onClick={() => remove(customer)}><Icon name="trash" /></button>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState
            iconName="users"
            title={customers.length ? 'Pelanggan tidak ditemukan' : 'Belum ada pelanggan'}
            description={customers.length ? 'Coba kata kunci lain atau tambahkan pelanggan baru.' : 'Tambahkan pelanggan pertama untuk mulai membuat order.'}
            action={<button className="btn btn-primary" type="button" onClick={() => setFormCustomer(null)}><Icon name="user-plus" /> Tambah pelanggan</button>}
          />
        )}
      </div>

      {formCustomer !== undefined ? (
        <CustomerFormModal
          customer={formCustomer}
          onClose={() => setFormCustomer(undefined)}
          onSaved={() => reload()}
        />
      ) : null}

      {detailId ? (
        <CustomerDetailModal
          customerId={detailId}
          onClose={() => setDetailId(null)}
          onChanged={reload}
          onEdit={(customer) => {
            setDetailId(null);
            setFormCustomer(customer);
          }}
          onChat={chat}
        />
      ) : null}
    </>
  );
}

function CustomerDetailModal({ customerId, onClose, onChanged, onEdit, onChat }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [orderId, setOrderId] = useState(null);

  async function load() {
    setLoading(true);
    setError('');
    try {
      setData(await apiFetch(`/customers/${customerId}`));
    } catch (loadError) {
      setError(loadError.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, [customerId]);

  const customer = data?.customer;
  const summary = data?.summary;
  const orders = data?.orders || [];

  return (
    <>
      <Modal
        open
        onClose={onClose}
        title="Detail pelanggan"
        subtitle={customer?.name || 'Memuat...'}
        size="modal-lg"
        footer={customer ? (
          <>
            <button className="btn whatsapp-btn" type="button" onClick={() => onChat(customer.phone)}><Icon name="chat" /> Chat WhatsApp</button>
            <button className="btn" type="button" onClick={() => onEdit(customer)}><Icon name="edit" /> Edit</button>
            <button className="btn btn-primary" type="button" onClick={onClose}>Tutup</button>
          </>
        ) : <button className="btn" type="button" onClick={onClose}>Tutup</button>}
      >
        {loading ? (
          <LoadingBlock label="Memuat pelanggan..." />
        ) : error ? (
          <ErrorBlock message={error} onRetry={load} />
        ) : customer ? (
          <>
            <div className="customer-detail-head">
              <Avatar id={customer.id} name={customer.name} size="avatar-lg" />
              <div>
                <h3>{customer.name}</h3>
                <p>Pelanggan sejak {fmtDate(customer.created_at)}</p>
              </div>
            </div>
            <div className="detail-info-list">
              <div className="detail-info"><Icon name="phone" /><span>{customer.phone}</span></div>
              <div className="detail-info"><Icon name="pin" /><span>{customer.address}</span></div>
              {customer.notes ? <div className="detail-info"><Icon name="info" /><span>{customer.notes}</span></div> : null}
            </div>
            <div className="detail-stats">
              <div className="detail-stat"><span>Total order</span><strong>{fmtNumber(summary.order_count, 0)}</strong></div>
              <div className="detail-stat"><span>Total belanja</span><strong>{fmtRp(summary.total_spent)}</strong></div>
              <div className="detail-stat"><span>Belum dibayar</span><strong>{fmtRp(summary.total_unpaid)}</strong></div>
            </div>
            <div className="order-section-title"><span>Riwayat transaksi</span><span className="small muted">{orders.length} order</span></div>
            {orders.length ? (
              <div className="history-list">
                {orders.map((order) => (
                  <div className="history-row" key={order.id}>
                    <div className="history-main">
                      <strong>{order.code} · {fmtRp(order.total)}</strong>
                      <span>{fmtDateTime(order.created_at)} · {Number(order.weight_kg) > 0 ? `${fmtNumber(order.weight_kg, 2)} kg` : 'satuan'}</span>
                    </div>
                    <div className="history-right">
                      <StatusBadge status={order.status} />
                      <div style={{ marginTop: 3 }}><PaymentBadge status={order.payment_status} /></div>
                    </div>
                    <button className="icon-action" type="button" title="Lihat transaksi" onClick={() => setOrderId(order.id)}>
                      <Icon name="arrow-right" />
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <div className="notice"><Icon name="info" /><span>Pelanggan ini belum memiliki transaksi.</span></div>
            )}
          </>
        ) : null}
      </Modal>

      {orderId ? (
        <OrderDetailModal
          orderId={orderId}
          onClose={() => setOrderId(null)}
          onChanged={() => {
            load();
            onChanged?.();
          }}
        />
      ) : null}
    </>
  );
}
