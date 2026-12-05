'use client';

import { useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useApi } from '@/lib/client/useApi';
import { useSession } from '@/components/AppShell';
import { useToast } from '@/components/Providers';
import { EmptyState, ErrorBlock, LoadingBlock, PageHeader } from '@/components/ui';
import CustomerFormModal from '@/components/CustomerFormModal';
import Modal from '@/components/Modal';
import Receipt from '@/components/Receipt';
import Icon from '@/components/Icon';
import { apiFetch } from '@/lib/client/api';
import { printReceipt } from '@/lib/client/print';
import { openWhatsApp } from '@/lib/client/whatsapp';
import {
  avatarClass,
  fmtDuration,
  fmtNumber,
  fmtRp,
  fmtWeight,
  initials,
} from '@/lib/format';

export default function PosPage() {
  const { settings } = useSession();
  const toast = useToast();
  const { data: customerData, loading: customersLoading, error: customersError, reload: reloadCustomers } = useApi('/customers');
  const { data: packageData, loading: packagesLoading, error: packagesError, reload: reloadPackages } = useApi('/packages');
  const [customer, setCustomer] = useState(null);
  const [items, setItems] = useState([]);
  const [discount, setDiscount] = useState('');
  const [extra, setExtra] = useState('');
  const [notes, setNotes] = useState('');
  const [method, setMethod] = useState('Tunai');
  const [payNow, setPayNow] = useState(true);
  const [cash, setCash] = useState('');
  const [search, setSearch] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [customerFormOpen, setCustomerFormOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [receipt, setReceipt] = useState(null);

  const customers = customerData?.customers || [];
  const packages = packageData?.packages || [];

  const totals = useMemo(() => {
    let subtotal = 0;
    let weight = 0;
    for (const item of items) {
      subtotal += Math.round(Number(item.price) * Number(item.qty));
      if (item.unit === 'kg') weight += Number(item.qty);
    }
    const discountValue = Math.max(0, Math.round(Number(discount) || 0));
    const extraValue = Math.max(0, Math.round(Number(extra) || 0));
    const total = Math.max(0, subtotal - discountValue + extraValue);
    return { subtotal, weight, discountValue, extraValue, total };
  }, [items, discount, extra]);

  const cashNumber = cash === '' ? totals.total : Number(cash) || 0;
  const change = Math.max(0, cashNumber - totals.total);
  const shortage = Math.max(0, totals.total - cashNumber);

  if ((customersLoading && !customerData) || (packagesLoading && !packageData)) {
    return <LoadingBlock label="Menyiapkan kasir..." />;
  }
  if ((customersError && !customerData) || (packagesError && !packageData)) {
    return <ErrorBlock message={customersError || packagesError} onRetry={() => { reloadCustomers(); reloadPackages(); }} />;
  }

  const filteredCustomers = customers
    .filter((item) => {
      const term = search.trim().toLowerCase();
      return !term
        || item.name.toLowerCase().includes(term)
        || item.phone.toLowerCase().includes(term)
        || item.address.toLowerCase().includes(term);
    })
    .slice(0, 8);

  function addPackage(pkg) {
    setItems((current) => {
      const index = current.findIndex((item) => item.id === pkg.id);
      if (index >= 0) {
        const next = [...current];
        next[index] = { ...next[index], qty: Math.round((Number(next[index].qty) + 1) * 100) / 100 };
        return next;
      }
      return [...current, { ...pkg, qty: 1 }];
    });
    setFormError('');
  }

  function updateQty(index, value) {
    setItems((current) => current.map((item, itemIndex) => {
      if (itemIndex !== index) return item;
      const numeric = Math.max(0, Number(value) || 0);
      return { ...item, qty: item.unit === 'pcs' ? Math.round(numeric) : numeric };
    }));
  }

  function stepQty(index, step) {
    setItems((current) => current.map((item, itemIndex) => {
      if (itemIndex !== index) return item;
      return { ...item, qty: Math.min(999, Math.max(1, Math.round(Number(item.qty) + step))) };
    }));
  }

  function removeItem(index) {
    setItems((current) => current.filter((_, itemIndex) => itemIndex !== index));
  }

  async function submitOrder() {
    setFormError('');
    if (!customer) {
      setFormError('Pilih pelanggan terlebih dahulu.');
      return;
    }
    if (!items.length) {
      setFormError('Tambahkan minimal satu layanan ke keranjang.');
      return;
    }
    if (items.some((item) => Number(item.qty) <= 0)) {
      setFormError('Berat atau jumlah layanan harus lebih dari nol.');
      return;
    }
    if (totals.discountValue > totals.subtotal + totals.extraValue) {
      setFormError('Diskon tidak boleh melebihi subtotal ditambah biaya tambahan.');
      return;
    }

    let payment = null;
    if (payNow && totals.total > 0) {
      const amount = method === 'Tunai' ? cashNumber : totals.total;
      if (amount < totals.total) {
        setFormError('Uang yang diterima kurang dari total. Matikan "Bayar sekarang" jika ingin menyimpan sebagai belum dibayar.');
        return;
      }
      payment = { amount, method };
    }

    setSubmitting(true);
    try {
      const result = await apiFetch('/orders', {
        method: 'POST',
        body: {
          customer_id: customer.id,
          items: items.map((item) => ({ package_id: item.id, qty: item.qty })),
          discount: totals.discountValue,
          extra_fee: totals.extraValue,
          notes,
          payment,
        },
      });
      const receiptMethod = method;
      setCustomer(null);
      setItems([]);
      setDiscount('');
      setExtra('');
      setNotes('');
      setMethod('Tunai');
      setPayNow(true);
      setCash('');
      setSearch('');
      setReceipt({ order: result.order, change: Number(result.change) || 0, method: receiptMethod });
      reloadCustomers();
      toast('Order berhasil dibuat.');
    } catch (submitError) {
      setFormError(submitError.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      <PageHeader
        title="Kasir"
        subtitle="Buat order baru, timbang cucian, dan proses pembayaran dalam satu layar."
        actions={<Link className="btn" href="/orders"><Icon name="receipt" /> Riwayat transaksi</Link>}
      />

      <div className="pos-layout">
        <div className="pos-left">
          <div className="card pos-card">
            <div className="card-head">
              <div><h3>Pelanggan</h3><p>Pilih pelanggan yang akan mencuci.</p></div>
              <button className="btn btn-sm" type="button" onClick={() => setCustomerFormOpen(true)}>
                <Icon name="user-plus" /> Pelanggan baru
              </button>
            </div>
            <div className="card-body">
              {customer ? (
                <div className="customer-selected">
                  <span className={`avatar ${avatarClass(customer.id)}`}>{initials(customer.name)}</span>
                  <div className="customer-selected-main">
                    <strong>{customer.name}</strong>
                    <span>{customer.phone} · {customer.address}</span>
                  </div>
                  <button className="btn btn-sm" type="button" onClick={() => setCustomer(null)}>Ganti</button>
                </div>
              ) : (
                <>
                  <div className="selected-hint">
                    <span>Belum ada pelanggan dipilih</span>
                    <span><Icon name="info" size={13} /> Bisa tambah pelanggan baru</span>
                  </div>
                  <div className="customer-search-wrap">
                    <div className="input-wrap">
                      <Icon name="search" className="input-ico" size={17} />
                      <input
                        className="input"
                        type="search"
                        placeholder="Cari nama, nomor HP, atau alamat..."
                        value={search}
                        onFocus={() => setSearchOpen(true)}
                        onChange={(event) => {
                          setSearch(event.target.value);
                          setSearchOpen(true);
                        }}
                        onBlur={() => setTimeout(() => setSearchOpen(false), 150)}
                      />
                    </div>
                    {searchOpen ? (
                      <div className="customer-results">
                        {filteredCustomers.length ? filteredCustomers.map((item) => (
                          <button
                            className="customer-result"
                            type="button"
                            key={item.id}
                            onMouseDown={(event) => event.preventDefault()}
                            onClick={() => {
                              setCustomer(item);
                              setSearch('');
                              setSearchOpen(false);
                              setFormError('');
                            }}
                          >
                            <span className={`avatar avatar-sm ${avatarClass(item.id)}`}>{initials(item.name)}</span>
                            <span className="customer-result-text">
                              <strong>{item.name}</strong>
                              <span>{item.phone} · {item.address}</span>
                            </span>
                          </button>
                        )) : (
                          <div className="customer-result-empty">
                            Pelanggan tidak ditemukan.{customers.length ? '' : ' Tambahkan pelanggan baru terlebih dahulu.'}
                          </div>
                        )}
                      </div>
                    ) : null}
                  </div>
                </>
              )}
            </div>
          </div>

          <div className="card pos-card">
            <div className="card-head">
              <div><h3>Pilih layanan</h3><p>Klik layanan untuk menambahkan ke keranjang.</p></div>
            </div>
            <div className="card-body">
              {packages.length ? (
                <div className="package-groups">
                  {[{ unit: 'kg', label: 'Layanan kiloan', icon: 'scale' }, { unit: 'pcs', label: 'Layanan satuan', icon: 'shirt' }].map((group) => {
                    const groupPackages = packages.filter((pkg) => pkg.unit === group.unit);
                    if (!groupPackages.length) return null;
                    return (
                      <div className="package-group" key={group.unit}>
                        <div className="package-group-title"><Icon name={group.icon} size={14} /> {group.label}</div>
                        <div className="package-grid">
                          {groupPackages.map((pkg) => (
                            <button className="pkg-card" type="button" key={pkg.id} onClick={() => addPackage(pkg)}>
                              <div className="pkg-top">
                                <span className="pkg-icon"><Icon name={pkg.unit === 'kg' ? 'scale' : 'shirt'} size={15} /></span>
                                <span className="pkg-add"><Icon name="plus" size={12} /></span>
                              </div>
                              <div className="pkg-name">{pkg.name}</div>
                              <div className="pkg-desc">{pkg.description || 'Layanan laundry'}</div>
                              <div className="pkg-bottom">
                                <span className="pkg-price">{fmtRp(pkg.price)} <small>/{pkg.unit === 'kg' ? 'kg' : 'pcs'}</small></span>
                                <span className="pkg-duration"><Icon name="clock" size={11} /> {fmtDuration(pkg.duration_hours)}</span>
                              </div>
                            </button>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <EmptyState iconName="box" title="Belum ada paket layanan" description="Admin perlu menambahkan paket dan harga terlebih dahulu." />
              )}
            </div>
          </div>

          <div className="card pos-card">
            <div className="card-head">
              <div>
                <h3>Keranjang</h3>
                <p>{items.length ? `${items.length} layanan${totals.weight > 0 ? ` · ${fmtWeight(totals.weight)}` : ''}` : 'Belum ada layanan dipilih.'}</p>
              </div>
              <span className="filter-count">{items.length ? `${items.length} item` : ''}</span>
            </div>
            <div className="card-body">
              {items.length ? (
                <div className="cart-list">
                  {items.map((item, index) => (
                    <div className="cart-item" key={item.id}>
                      <div>
                        <div className="cart-name">{item.name}</div>
                        <div className="cart-meta">{fmtRp(item.price)} / {item.unit === 'kg' ? 'kg' : 'pcs'}</div>
                      </div>
                      <div className="qty-control">
                        {item.unit === 'kg' ? (
                          <>
                            <input
                              className="qty-input"
                              type="number"
                              min="0.1"
                              max="999"
                              step="0.1"
                              value={item.qty}
                              onChange={(event) => updateQty(index, event.target.value)}
                              onBlur={() => { if (Number(item.qty) < 0.1) updateQty(index, 1); }}
                              aria-label={`Berat ${item.name}`}
                            />
                            <span className="qty-unit">kg</span>
                          </>
                        ) : (
                          <>
                            <button className="qty-btn" type="button" onClick={() => stepQty(index, -1)} aria-label="Kurangi">−</button>
                            <input
                              className="qty-input"
                              type="number"
                              min="1"
                              max="999"
                              step="1"
                              value={item.qty}
                              onChange={(event) => updateQty(index, event.target.value)}
                              onBlur={() => { if (Number(item.qty) < 1) updateQty(index, 1); }}
                              aria-label={`Jumlah ${item.name}`}
                            />
                            <button className="qty-btn" type="button" onClick={() => stepQty(index, 1)} aria-label="Tambah">+</button>
                          </>
                        )}
                      </div>
                      <div className="cart-line-total">{fmtRp(Math.round(item.price * item.qty))}</div>
                      <button className="icon-action danger cart-remove" type="button" onClick={() => removeItem(index)} aria-label="Hapus">
                        <Icon name="trash" />
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="cart-empty">
                  <div className="cart-empty-icon"><Icon name="cart" /></div>
                  <strong>Keranjang masih kosong</strong>
                  <span>Pilih layanan di atas untuk mulai mencatat cucian.</span>
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="pos-right">
          <div className="card summary-card">
            <div className="card-head">
              <div><h3>Ringkasan order</h3><p>Periksa total sebelum menyimpan.</p></div>
              <span className="filter-count">{items.length ? `${items.length} layanan` : ''}</span>
            </div>
            <div className="card-body">
              <div className="summary-row"><span>Subtotal</span><strong>{fmtRp(totals.subtotal)}</strong></div>
              <div className="summary-row"><span>Berat cucian</span><strong>{totals.weight > 0 ? fmtWeight(totals.weight) : '—'}</strong></div>
              <div className="summary-inputs">
                <div>
                  <label htmlFor="pos-discount">Diskon</label>
                  <div className="input-rp">
                    <span>Rp</span>
                    <input id="pos-discount" type="number" min="0" step="500" value={discount} onChange={(event) => setDiscount(event.target.value)} placeholder="0" />
                  </div>
                </div>
                <div>
                  <label htmlFor="pos-extra">Biaya tambahan</label>
                  <div className="input-rp">
                    <span>Rp</span>
                    <input id="pos-extra" type="number" min="0" step="500" value={extra} onChange={(event) => setExtra(event.target.value)} placeholder="0" />
                  </div>
                </div>
              </div>
              <div className="summary-total">
                <span>Total</span>
                <strong className={totals.total <= 0 ? 'zero' : ''}>{fmtRp(totals.total)}</strong>
              </div>

              <div className="pay-section">
                <label className="switch-row">
                  <span>
                    <span className="switch-label">Bayar sekarang</span>
                    <span className="switch-desc">Matikan jika pelanggan belum membayar.</span>
                  </span>
                  <span className="switch">
                    <input type="checkbox" checked={payNow} onChange={(event) => setPayNow(event.target.checked)} aria-label="Bayar sekarang" />
                    <span className="switch-track" />
                  </span>
                </label>

                {!payNow ? (
                  <div className="pay-disabled-note">Order akan disimpan sebagai <strong>belum dibayar</strong>. Pembayaran bisa dicatat nanti dari halaman Transaksi.</div>
                ) : totals.total <= 0 ? (
                  <div className="notice green"><Icon name="check-circle" /><span>Tidak ada tagihan. Order tetap bisa disimpan.</span></div>
                ) : (
                  <>
                    <div className="segmented">
                      {['Tunai', 'QRIS', 'Transfer'].map((option) => (
                        <button className={`seg-btn ${method === option ? 'active' : ''}`.trim()} type="button" key={option} onClick={() => setMethod(option)}>
                          {option}
                        </button>
                      ))}
                    </div>
                    {method === 'Tunai' ? (
                      <>
                        <label className="field-label" htmlFor="pos-cash">Uang diterima</label>
                        <div className="input-rp">
                          <span>Rp</span>
                          <input
                            id="pos-cash"
                            type="number"
                            min="0"
                            step="1000"
                            value={cash}
                            onChange={(event) => setCash(event.target.value)}
                            placeholder={String(totals.total)}
                          />
                        </div>
                        <div className="quick-cash">
                          <button className="chip-btn" type="button" onClick={() => setCash(String(totals.total))}>Uang pas</button>
                          <button className="chip-btn" type="button" onClick={() => setCash('50000')}>50.000</button>
                          <button className="chip-btn" type="button" onClick={() => setCash('100000')}>100.000</button>
                          <button className="chip-btn" type="button" onClick={() => setCash('200000')}>200.000</button>
                        </div>
                        <div className={`pay-hint ${change > 0 ? 'positive' : shortage > 0 ? 'warning' : ''}`.trim()}>
                          {change > 0 ? <><span>Kembalian</span><strong>{fmtRp(change)}</strong></> : null}
                          {shortage > 0 ? <><span>Uang kurang</span><strong>{fmtRp(shortage)}</strong></> : null}
                          {!change && !shortage ? <><span>Status</span><strong>Uang pas</strong></> : null}
                        </div>
                      </>
                    ) : (
                      <>
                        <div className="pay-hint positive"><span>Pembayaran {method}</span><strong>{fmtRp(totals.total)}</strong></div>
                        <div className="field-hint" style={{ marginTop: 7 }}>Pastikan pembayaran {method} sudah diterima sebelum menyimpan.</div>
                      </>
                    )}
                  </>
                )}

                <div className="pos-notes">
                  <label className="field-label" htmlFor="pos-notes">Catatan order <span className="muted">(opsional)</span></label>
                  <textarea
                    className="textarea"
                    id="pos-notes"
                    maxLength={500}
                    value={notes}
                    onChange={(event) => setNotes(event.target.value)}
                    placeholder="Contoh: pisahkan pakaian putih, tanpa pewangi"
                  />
                </div>

                {formError ? <div className="form-error"><Icon name="alert" /><span>{formError}</span></div> : null}

                <button className="btn btn-primary btn-lg btn-block pos-submit" type="button" onClick={submitOrder} disabled={submitting}>
                  {submitting ? <><span className="spinner spinner-sm" /> Menyimpan order...</> : (
                    payNow && totals.total > 0
                      ? <><Icon name="check" /> Simpan &amp; bayar {fmtRp(totals.total)}</>
                      : totals.total > 0
                        ? <><Icon name="receipt" /> Simpan order (belum bayar)</>
                        : <><Icon name="receipt" /> Simpan order</>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {customerFormOpen ? (
        <CustomerFormModal
          onClose={() => setCustomerFormOpen(false)}
          onSaved={(newCustomer) => {
            setCustomer(newCustomer);
            reloadCustomers();
          }}
        />
      ) : null}

      {receipt ? (
        <ReceiptModal receipt={receipt} settings={settings} onClose={() => setReceipt(null)} />
      ) : null}
    </>
  );
}

function ReceiptModal({ receipt, settings, onClose }) {
  const toast = useToast();
  const receiptRef = useRef(null);
  const order = receipt.order;
  return (
    <Modal
      open
      onClose={onClose}
      title="Order berhasil dibuat"
      subtitle={`${order.code} · ${order.customer_name}`}
      size="modal-sm"
      footer={(
        <>
          <button className="btn" type="button" onClick={() => printReceipt(receiptRef.current?.querySelector('.receipt'))}><Icon name="printer" /> Cetak struk</button>
          {order.customer_phone ? (
            <button
              className="btn whatsapp-btn"
              type="button"
              onClick={() => {
                if (!openWhatsApp(order, settings, 'wa_created')) toast('Nomor WhatsApp pelanggan tidak valid.', 'error');
              }}
            >
              <Icon name="chat" /> WhatsApp
            </button>
          ) : null}
          <button className="btn btn-primary" type="button" onClick={onClose}>Selesai</button>
        </>
      )}
    >
      <div className="receipt-paper" ref={receiptRef}>
        <Receipt order={order} settings={settings} change={receipt.change} method={receipt.method} />
      </div>
    </Modal>
  );
}
