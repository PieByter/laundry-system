'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Modal from './Modal';
import Icon from './Icon';
import Receipt from './Receipt';
import { useSession } from './AppShell';
import { useConfirm, useToast } from './Providers';
import { apiFetch } from '@/lib/client/api';
import { printReceipt } from '@/lib/client/print';
import { buildWaMessage, openWhatsApp } from '@/lib/client/whatsapp';
import {
  fmtDateTime,
  fmtQty,
  fmtRp,
  fmtWeight,
  statusTemplateKey,
} from '@/lib/format';
import { StatusBadge, PaymentBadge } from './ui';

const FLOW = ['baru', 'proses', 'siap', 'selesai'];
const FLOW_LABEL = { baru: 'Baru', proses: 'Diproses', siap: 'Siap', selesai: 'Selesai' };

export default function OrderDetailModal({ orderId, onClose, onChanged }) {
  const { user, settings } = useSession();
  const confirm = useConfirm();
  const toast = useToast();
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyStatus, setBusyStatus] = useState('');
  const [paymentOpen, setPaymentOpen] = useState(false);
  const [offer, setOffer] = useState(null);
  const receiptRef = useRef(null);

  const load = useCallback(async () => {
    if (!orderId) return;
    setLoading(true);
    setError('');
    try {
      const result = await apiFetch(`/orders/${orderId}`);
      setOrder(result.order);
    } catch (loadError) {
      setError(loadError.message);
    } finally {
      setLoading(false);
    }
  }, [orderId]);

  useEffect(() => {
    load();
  }, [load]);

  async function changeStatus(status) {
    if (!order || status === order.status) return;
    setBusyStatus(status);
    try {
      const result = await apiFetch(`/orders/${order.id}/status`, { method: 'PATCH', body: { status } });
      setOrder(result.order);
      onChanged?.();
      toast(`Status diubah menjadi "${FLOW_LABEL[status] || status}".`);
      if (status === 'siap' && result.order.customer_phone) {
        setOffer({
          templateKey: 'wa_ready',
          title: 'Cucian siap diambil',
          subtitle: `Kabari ${result.order.customer_name} bahwa cucian sudah siap.`,
        });
      }
    } catch (statusError) {
      toast(statusError.message, 'error');
    } finally {
      setBusyStatus('');
    }
  }

  async function cancelOrder() {
    const confirmed = await confirm({
      title: 'Batalkan transaksi?',
      message: (
        <>Transaksi <strong>{order.code}</strong> akan ditandai dibatalkan. Pembayaran yang sudah masuk tetap tercatat dan dapat dikembalikan lewat pencatatan pengeluaran.</>
      ),
      confirmText: 'Ya, batalkan',
      danger: true,
    });
    if (!confirmed) return;
    try {
      await apiFetch(`/orders/${order.id}/status`, { method: 'PATCH', body: { status: 'batal' } });
      toast('Transaksi berhasil dibatalkan.');
      onChanged?.();
      onClose();
    } catch (cancelError) {
      toast(cancelError.message, 'error');
    }
  }

  function handleWhatsApp(templateKey = null) {
    if (!order) return;
    if (!openWhatsApp(order, settings, templateKey || statusTemplateKey(order))) {
      toast('Nomor WhatsApp pelanggan tidak valid.', 'error');
    }
  }

  const isAdmin = user.role === 'admin';
  const currentIndex = order ? FLOW.indexOf(order.status) : -1;
  const canShowFlow = order && (isAdmin || order.status !== 'batal');
  const canPay = order && order.remaining > 0 && order.status !== 'batal';

  return (
    <>
      <Modal
        open
        onClose={onClose}
        title={order?.code || 'Detail transaksi'}
        subtitle={order ? `Detail transaksi · dibuat ${fmtDateTime(order.created_at)}` : 'Memuat transaksi...'}
        size="modal-xl"
        footer={order ? (
          <>
            {isAdmin && order.status !== 'batal' ? (
              <button className="btn btn-danger-soft left" type="button" onClick={cancelOrder}>
                <Icon name="x" /> Batalkan
              </button>
            ) : null}
            <button className="btn" type="button" onClick={() => printReceipt(receiptRef.current)}>
              <Icon name="printer" /> Cetak
            </button>
            {order.customer_phone ? (
              <button className="btn whatsapp-btn" type="button" onClick={() => handleWhatsApp()}>
                <Icon name="chat" /> WhatsApp
              </button>
            ) : null}
            <button className="btn btn-primary" type="button" onClick={onClose}>Tutup</button>
          </>
        ) : (
          <button className="btn" type="button" onClick={onClose}>Tutup</button>
        )}
      >
        {loading ? (
          <div className="loading-screen" style={{ minHeight: 220 }}><span className="spinner" /><span>Memuat transaksi...</span></div>
        ) : error ? (
          <div className="empty-state"><div className="empty-icon"><Icon name="alert" /></div><h4>Gagal memuat</h4><p>{error}</p></div>
        ) : order ? (
          <>
            <div className="order-status-head">
              <StatusBadge status={order.status} />
              <PaymentBadge status={order.payment_status} />
              <span className="cell-sub" style={{ margin: 0 }}>
                Dibuat {fmtDateTime(order.created_at)}{order.cashier_name ? ` oleh ${order.cashier_name}` : ''}
              </span>
            </div>

            <div className="order-meta-grid" style={{ marginTop: 14 }}>
              <div className="order-meta"><span>Pelanggan</span><strong>{order.customer_name}</strong></div>
              <div className="order-meta"><span>Telepon</span><strong>{order.customer_phone || '—'}</strong></div>
              <div className="order-meta"><span>Berat cucian</span><strong>{Number(order.weight_kg) > 0 ? fmtWeight(order.weight_kg) : '—'}</strong></div>
              <div className="order-meta"><span>Estimasi selesai</span><strong>{fmtDateTime(order.due_at)}</strong></div>
              <div className="order-meta"><span>Diambil</span><strong>{order.taken_at ? fmtDateTime(order.taken_at) : 'Belum diambil'}</strong></div>
              <div className="order-meta"><span>Pembayaran</span><strong>{order.payment_status === 'lunas' ? 'Lunas' : order.payment_status === 'sebagian' ? 'Dibayar sebagian' : 'Belum dibayar'}</strong></div>
            </div>

            {order.customer_address ? (
              <div className="detail-info"><Icon name="pin" /><span>{order.customer_address}</span></div>
            ) : null}

            <div className="order-section">
              <div className="order-section-title">
                <span>Status cucian</span>
                <span className="small muted">{order.status === 'batal' ? 'Dibatalkan' : 'Klik untuk memperbarui'}</span>
              </div>
              {order.status === 'batal' ? (
                <div className="notice amber">
                  <Icon name="alert" />
                  <span>Transaksi ini dibatalkan.{isAdmin ? ' Admin dapat mengaktifkan kembali dengan memilih status di bawah.' : ''}</span>
                </div>
              ) : null}
              {canShowFlow ? (
                <div className="status-flow">
                  {FLOW.map((status, index) => (
                    <button
                      className={`status-step ${order.status === status ? 'active' : ''} ${currentIndex > index ? 'done' : ''}`.trim()}
                      type="button"
                      key={status}
                      disabled={Boolean(busyStatus)}
                      onClick={() => changeStatus(status)}
                    >
                      {currentIndex > index ? <Icon name="check" size={12} /> : null}
                      {busyStatus === status ? '...' : FLOW_LABEL[status]}
                    </button>
                  ))}
                </div>
              ) : null}
            </div>

            <div className="order-section">
              <div className="order-section-title"><span>Rincian layanan</span><span className="small muted">{order.items.length} item</span></div>
              <div className="detail-items">
                {order.items.map((item) => (
                  <div className="detail-item" key={item.id}>
                    <div className="detail-item-name">
                      {item.name}
                      <small>{fmtQty(item.qty)} {item.unit === 'kg' ? 'kg' : 'pcs'} × {fmtRp(item.price)}</small>
                    </div>
                    <div className="detail-item-total">{fmtRp(item.subtotal)}</div>
                  </div>
                ))}
              </div>
              <div className="totals-box">
                <div className="totals-row"><span>Subtotal</span><strong>{fmtRp(order.subtotal)}</strong></div>
                {Number(order.discount) > 0 ? <div className="totals-row"><span>Diskon</span><strong>-{fmtRp(order.discount)}</strong></div> : null}
                {Number(order.extra_fee) > 0 ? <div className="totals-row"><span>Biaya tambahan</span><strong>{fmtRp(order.extra_fee)}</strong></div> : null}
                <div className="totals-row grand"><span>Total</span><strong>{fmtRp(order.total)}</strong></div>
                <div className="totals-row"><span>Dibayar</span><strong>{fmtRp(order.paid_amount)}</strong></div>
                {order.remaining > 0 ? <div className="totals-row due"><span>Sisa tagihan</span><strong>{fmtRp(order.remaining)}</strong></div> : null}
              </div>
              {canPay ? (
                <div className="order-action-row">
                  <button className="btn btn-primary btn-sm" type="button" onClick={() => setPaymentOpen(true)}>
                    <Icon name="wallet" /> Tambah pembayaran
                  </button>
                </div>
              ) : null}
            </div>

            {order.payments.length ? (
              <div className="order-section">
                <div className="order-section-title"><span>Riwayat pembayaran</span></div>
                <div className="payment-history">
                  {order.payments.map((payment) => (
                    <div className="payment-history-row" key={payment.id}>
                      <span>{fmtDateTime(payment.paid_at)} · {payment.method}{payment.cashier_name ? ` · ${payment.cashier_name}` : ''}</span>
                      <strong>{fmtRp(payment.amount)}</strong>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}

            {order.notes ? <div className="order-notes"><strong>Catatan:</strong> {order.notes}</div> : null}

            <div ref={receiptRef} className="print-only">
              <Receipt order={order} settings={settings} />
            </div>
          </>
        ) : null}
      </Modal>

      {order ? (
        <PaymentModal
          open={paymentOpen}
          order={order}
          onClose={() => setPaymentOpen(false)}
          onPaid={(updated) => {
            setOrder(updated);
            setPaymentOpen(false);
            onChanged?.();
          }}
        />
      ) : null}

      {offer && order ? (
        <WhatsAppOfferModal
          order={order}
          settings={settings}
          templateKey={offer.templateKey}
          title={offer.title}
          subtitle={offer.subtitle}
          onClose={() => setOffer(null)}
          onSend={() => {
            handleWhatsApp(offer.templateKey);
            setOffer(null);
          }}
        />
      ) : null}
    </>
  );
}

function PaymentModal({ open, order, onClose, onPaid }) {
  const toast = useToast();
  const remaining = Number(order.remaining) || 0;
  const [amount, setAmount] = useState(String(remaining));
  const [method, setMethod] = useState('Tunai');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setAmount(String(remaining));
      setMethod('Tunai');
      setNote('');
      setError('');
      setSaving(false);
    }
  }, [open, remaining]);

  const numericAmount = Number(amount) || 0;
  const change = Math.max(0, numericAmount - remaining);
  const shortage = Math.max(0, remaining - numericAmount);

  async function submit(event) {
    event.preventDefault();
    setError('');
    if (numericAmount <= 0) {
      setError('Jumlah pembayaran harus lebih dari nol.');
      return;
    }
    setSaving(true);
    try {
      const result = await apiFetch(`/orders/${order.id}/payments`, {
        method: 'POST',
        body: { amount: numericAmount, method, note },
      });
      toast('Pembayaran berhasil dicatat.');
      onPaid(result.order);
    } catch (payError) {
      setError(payError.message);
      setSaving(false);
    }
  }

  return (
    <Modal
      open={open}
      top
      onClose={onClose}
      title="Tambah pembayaran"
      subtitle={`${order.code} · ${order.customer_name}`}
      footer={(
        <>
          <button className="btn" type="button" onClick={onClose} disabled={saving}>Batal</button>
          <button className="btn btn-primary" type="submit" form="payment-form" disabled={saving}>
            <Icon name="check" /> {saving ? 'Menyimpan...' : 'Simpan pembayaran'}
          </button>
        </>
      )}
    >
      <div className="modal-amount">
        <span>Sisa tagihan {order.code}</span>
        <strong>{fmtRp(remaining)}</strong>
      </div>
      <form id="payment-form" onSubmit={submit} noValidate>
        {error ? <div className="form-error"><Icon name="alert" /><span>{error}</span></div> : null}
        <div className="field">
          <label htmlFor="payment-amount">Jumlah dibayar</label>
          <div className="input-rp">
            <span>Rp</span>
            <input id="payment-amount" type="number" min="1" value={amount} onChange={(event) => setAmount(event.target.value)} />
          </div>
          <div className="field-hint">Boleh lebih dari sisa tagihan untuk pembayaran tunai.</div>
        </div>
        <div className="field-row">
          <div className="field">
            <label htmlFor="payment-method">Metode</label>
            <select className="select" id="payment-method" value={method} onChange={(event) => setMethod(event.target.value)}>
              <option>Tunai</option>
              <option>QRIS</option>
              <option>Transfer</option>
            </select>
          </div>
          <div className="field">
            <label htmlFor="payment-note">Catatan <span className="muted">(opsional)</span></label>
            <input className="input" id="payment-note" value={note} onChange={(event) => setNote(event.target.value)} maxLength={200} placeholder="Contoh: pelunasan" />
          </div>
        </div>
        <div className={`pay-hint ${change > 0 ? 'positive' : shortage > 0 ? 'warning' : ''}`.trim()}>
          {change > 0 ? <><span>Kembalian</span><strong>{fmtRp(change)}</strong></> : null}
          {shortage > 0 ? <><span>Sisa setelah pembayaran</span><strong>{fmtRp(shortage)}</strong></> : null}
          {!change && !shortage ? <><span>Status</span><strong>Lunas</strong></> : null}
        </div>
      </form>
    </Modal>
  );
}

function WhatsAppOfferModal({ order, settings, templateKey, title, subtitle, onClose, onSend }) {
  const message = buildWaMessage(order, settings, templateKey);
  return (
    <Modal
      open
      top
      size="modal-sm"
      onClose={onClose}
      title={title}
      subtitle={subtitle}
      footer={(
        <>
          <button className="btn" type="button" onClick={onClose}>Nanti saja</button>
          <button className="btn btn-primary" type="button" onClick={onSend}>
            <Icon name="chat" /> Buka WhatsApp
          </button>
        </>
      )}
    >
      <div className="modal-note">
        Pesan akan dikirim ke <strong>{order.customer_name}</strong> ({order.customer_phone || '-'}) melalui WhatsApp.
      </div>
      <div className="message-preview">{message}</div>
    </Modal>
  );
}
