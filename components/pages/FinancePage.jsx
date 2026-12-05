'use client';

import { useState } from 'react';
import { useApi } from '@/lib/client/useApi';
import { useConfirm, useToast } from '@/components/Providers';
import {
  BarChart,
  EmptyState,
  ErrorBlock,
  LoadingBlock,
  PageHeader,
  StatCard,
} from '@/components/ui';
import Modal from '@/components/Modal';
import Icon from '@/components/Icon';
import OrderDetailModal from '@/components/OrderDetailModal';
import { apiFetch } from '@/lib/client/api';
import {
  EXPENSE_CATEGORIES,
  currentMonthLocal,
  fmtDate,
  fmtDateTime,
  fmtMonth,
  fmtNumber,
  fmtRp,
  todayLocal,
} from '@/lib/format';

export default function FinancePage() {
  const toast = useToast();
  const confirm = useConfirm();
  const [month, setMonth] = useState(currentMonthLocal());
  const { data, loading, error, reload } = useApi(`/finance/summary?month=${month}`);
  const [expenseModal, setExpenseModal] = useState(null); // null closed, {} new, expense edit
  const [orderId, setOrderId] = useState(null);

  if (loading && !data) return <LoadingBlock label="Menghitung keuangan..." />;
  if (error && !data) return <ErrorBlock message={error} onRetry={reload} />;
  if (!data) return null;

  const margin = data.income.total > 0 ? Math.round((data.net / data.income.total) * 100) : 0;
  const maxCategory = Math.max(1, ...data.categories.map((category) => Number(category.total) || 0));

  async function deleteExpense(expense) {
    const confirmed = await confirm({
      title: 'Hapus pengeluaran?',
      message: <>Pengeluaran <strong>{expense.description}</strong> sebesar <strong>{fmtRp(expense.amount)}</strong> akan dihapus.</>,
      confirmText: 'Ya, hapus',
      danger: true,
    });
    if (!confirmed) return;
    try {
      await apiFetch(`/expenses/${expense.id}`, { method: 'DELETE' });
      toast('Pengeluaran berhasil dihapus.');
      reload();
    } catch (deleteError) {
      toast(deleteError.message, 'error');
    }
  }

  return (
    <>
      <PageHeader
        title="Keuangan"
        subtitle="Pantau pemasukan, pengeluaran, gaji, dan laba bersih laundry."
        actions={(
          <>
            <label className="month-picker">
              <Icon name="calendar" size={16} />
              <input type="month" value={month} onChange={(event) => event.target.value && setMonth(event.target.value)} />
            </label>
            <a className="btn" href={`/api/finance/export?month=${month}`} download>
              <Icon name="download" /> Ekspor CSV
            </a>
            <button className="btn btn-primary" type="button" onClick={() => setExpenseModal({})}>
              <Icon name="plus" /> Pengeluaran
            </button>
          </>
        )}
      />

      <div className="stats-grid">
        <StatCard
          label="Pemasukan"
          value={fmtRp(data.income.total)}
          iconName="trending-up"
          tone="teal"
          note={<><strong>{fmtNumber(data.income.count, 0)}</strong> pembayaran · {fmtNumber(data.orders.count, 0)} order</>}
        />
        <StatCard
          label="Pengeluaran operasional"
          value={fmtRp(data.expense.total)}
          iconName="wallet"
          tone="amber"
          note={<><strong>{fmtNumber(data.expense.count, 0)}</strong> catatan pengeluaran</>}
        />
        <StatCard
          label="Gaji dibayar"
          value={fmtRp(data.payroll.total)}
          iconName="banknote"
          tone="blue"
          note={<><strong>{fmtNumber(data.payroll.count, 0)}</strong> karyawan dibayar</>}
        />
        <StatCard
          label="Laba bersih"
          value={fmtRp(data.net)}
          iconName="check-circle"
          tone="violet"
          note={data.income.total > 0 ? `Margin ${margin}% dari pemasukan` : 'Pemasukan − operasional − gaji'}
          valueClass={`sm ${data.net < 0 ? 'negative' : 'positive'}`}
        />
      </div>

      {data.receivable.count > 0 ? (
        <div className="alert-card">
          <div className="alert-icon"><Icon name="alert" /></div>
          <div className="alert-main">
            <strong>Piutang berjalan {fmtRp(data.receivable.total)}</strong>
            <span>{fmtNumber(data.receivable.count, 0)} order belum lunas. Segera cek dan tagih pembayarannya.</span>
          </div>
          <a className="btn btn-sm btn-amber-soft" href="/orders?payment=unpaid">Lihat piutang <Icon name="arrow-right" /></a>
        </div>
      ) : null}

      <div className="finance-grid">
        <div className="card">
          <div className="card-head">
            <div><h3>Arus kas 6 bulan</h3><p>Pemasukan dan pengeluaran termasuk gaji</p></div>
          </div>
          <div className="card-body tight">
            <BarChart
              labels={data.chart.labels}
              series={[
                { label: 'Pemasukan', values: data.chart.income },
                { label: 'Pengeluaran', values: data.chart.expense, className: 'expense' },
              ]}
            />
          </div>
        </div>

        <div className="card">
          <div className="card-head">
            <div><h3>Komposisi pengeluaran</h3><p>Biaya operasional bulan ini</p></div>
          </div>
          <div className="card-body">
            {data.categories.length ? (
              <div className="composition-list">
                {data.categories.map((category, index) => (
                  <div className="composition-row" key={category.category}>
                    <div className="composition-top">
                      <span>{category.category} <span className="muted">· {data.expense.total > 0 ? Math.round((category.total / data.expense.total) * 100) : 0}%</span></span>
                      <strong>{fmtRp(category.total)}</strong>
                    </div>
                    <div className="composition-track">
                      <div className={`composition-fill ${index % 3 === 1 ? 'c2' : index % 3 === 2 ? 'c3' : ''}`.trim()} style={{ width: `${Math.round((category.total / maxCategory) * 100)}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="composition-empty">Belum ada pengeluaran operasional bulan ini.</div>
            )}
            <div className="divider" />
            <div className="summary-row"><span>Total operasional</span><strong>{fmtRp(data.expense.total)}</strong></div>
            <div className="field-hint" style={{ marginTop: 6 }}>Belum termasuk gaji karyawan {fmtRp(data.payroll.total)}.</div>
          </div>
        </div>
      </div>

      <div className="finance-tables">
        <div className="card">
          <div className="card-head">
            <div><h3>Pemasukan</h3><p>{fmtNumber(data.payments.length, 0)} pembayaran · {fmtMonth(data.month)}</p></div>
            <span className="badge badge-green">{fmtRp(data.income.total)}</span>
          </div>
          <div className="table-wrap">
            <table className="data-table">
              <thead><tr><th>Order / tanggal</th><th>Pelanggan / metode</th><th className="num">Jumlah</th></tr></thead>
              <tbody>
                {data.payments.length ? data.payments.map((payment) => (
                  <tr key={payment.id}>
                    <td>
                      <button className="code-button" type="button" onClick={() => setOrderId(payment.order_id)}>{payment.code}</button>
                      <div className="cell-sub">{fmtDateTime(payment.paid_at)}</div>
                    </td>
                    <td>
                      <div className="cell-main">{payment.customer_name}</div>
                      <div className="cell-sub">{payment.method}{payment.cashier_name ? ` · ${payment.cashier_name}` : ''}</div>
                    </td>
                    <td className="num"><span className="money-in">{fmtRp(payment.amount)}</span></td>
                  </tr>
                )) : (
                  <tr><td colSpan={3}><EmptyState title="Belum ada pemasukan" description="Pembayaran order bulan ini akan tampil di sini." /></td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="card">
          <div className="card-head">
            <div><h3>Pengeluaran operasional</h3><p>{fmtNumber(data.expenses.length, 0)} catatan · {fmtMonth(data.month)}</p></div>
            <button className="btn btn-sm" type="button" onClick={() => setExpenseModal({})}><Icon name="plus" /> Tambah</button>
          </div>
          <div className="table-wrap">
            <table className="data-table">
              <thead><tr><th>Kategori / keterangan</th><th className="num">Jumlah</th><th /></tr></thead>
              <tbody>
                {data.expenses.length ? data.expenses.map((expense) => (
                  <tr key={expense.id}>
                    <td>
                      <div className="cell-main">{expense.category}</div>
                      <div className="cell-sub">{fmtDate(expense.date)} · {expense.description}</div>
                    </td>
                    <td className="num"><span className="money-out">{fmtRp(expense.amount)}</span></td>
                    <td className="actions">
                      <div className="row-actions">
                        <button className="icon-action" type="button" title="Edit" onClick={() => setExpenseModal(expense)}><Icon name="edit" /></button>
                        <button className="icon-action danger" type="button" title="Hapus" onClick={() => deleteExpense(expense)}><Icon name="trash" /></button>
                      </div>
                    </td>
                  </tr>
                )) : (
                  <tr><td colSpan={3}>
                    <EmptyState
                      title="Belum ada pengeluaran"
                      description="Catat sabun, listrik, sewa, dan biaya operasional lain di sini."
                      action={<button className="btn btn-sm" type="button" onClick={() => setExpenseModal({})}><Icon name="plus" /> Catat pengeluaran</button>}
                    />
                  </td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <div className="card" style={{ marginTop: 17 }}>
        <div className="card-head">
          <div><h3>Gaji dibayar bulan ini</h3><p>Otomatis mengurangi laba bersih pada periode pembayaran.</p></div>
          <a className="link-arrow" href="/payroll">Kelola gaji <Icon name="arrow-right" size={14} /></a>
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <thead><tr><th>Karyawan</th><th>Periode gaji</th><th>Tanggal bayar</th><th className="num">Jumlah</th></tr></thead>
            <tbody>
              {data.payrolls.length ? data.payrolls.map((payroll) => (
                <tr key={payroll.id}>
                  <td><div className="cell-main">{payroll.employee_name}</div><div className="cell-sub">{payroll.position}</div></td>
                  <td>{fmtMonth(payroll.period)}</td>
                  <td>{fmtDate(payroll.paid_at)}</td>
                  <td className="num"><span className="money-out">{fmtRp(payroll.total)}</span></td>
                </tr>
              )) : (
                <tr><td colSpan={4}>
                  <EmptyState
                    title="Belum ada gaji dibayar"
                    description="Gaji yang ditandai sudah dibayar akan muncul di sini."
                    action={<a className="btn btn-sm" href="/payroll"><Icon name="banknote" /> Buka halaman gaji</a>}
                  />
                </td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {expenseModal !== null ? (
        <ExpenseModal
          expense={expenseModal?.id ? expenseModal : null}
          month={month}
          onClose={() => setExpenseModal(null)}
          onSaved={reload}
        />
      ) : null}

      {orderId ? (
        <OrderDetailModal orderId={orderId} onClose={() => setOrderId(null)} onChanged={reload} />
      ) : null}
    </>
  );
}

function ExpenseModal({ expense, month, onClose, onSaved }) {
  const toast = useToast();
  const isEdit = Boolean(expense?.id);
  const defaultDate = expense?.date || (month === currentMonthLocal() ? todayLocal() : `${month}-01`);
  const [date, setDate] = useState(defaultDate);
  const [category, setCategory] = useState(expense?.category || EXPENSE_CATEGORIES[0]);
  const [description, setDescription] = useState(expense?.description || '');
  const [amount, setAmount] = useState(String(expense?.amount ?? ''));
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const categories = expense?.category && !EXPENSE_CATEGORIES.includes(expense.category)
    ? [...EXPENSE_CATEGORIES, expense.category]
    : EXPENSE_CATEGORIES;

  async function submit(event) {
    event.preventDefault();
    setError('');
    if (!date) return setError('Tanggal wajib diisi.');
    if (!description.trim()) return setError('Keterangan wajib diisi.');
    if (!Number(amount) || Number(amount) < 100) return setError('Jumlah minimal Rp 100.');
    setSaving(true);
    try {
      await apiFetch(isEdit ? `/expenses/${expense.id}` : '/expenses', {
        method: isEdit ? 'PUT' : 'POST',
        body: { date, category, description, amount: Number(amount) },
      });
      toast(isEdit ? 'Pengeluaran diperbarui.' : 'Pengeluaran berhasil dicatat.');
      onSaved?.();
      onClose();
    } catch (submitError) {
      setError(submitError.message);
      setSaving(false);
    }
  }

  return (
    <Modal
      open
      onClose={() => { if (!saving) onClose(); }}
      title={isEdit ? 'Edit pengeluaran' : 'Catat pengeluaran'}
      subtitle="Biaya operasional di luar gaji karyawan."
      footer={(
        <>
          <button className="btn" type="button" onClick={onClose} disabled={saving}>Batal</button>
          <button className="btn btn-primary" type="submit" form="expense-form" disabled={saving}>
            <Icon name="check" /> {saving ? 'Menyimpan...' : (isEdit ? 'Simpan perubahan' : 'Catat pengeluaran')}
          </button>
        </>
      )}
    >
      <form id="expense-form" onSubmit={submit} noValidate>
        {error ? <div className="form-error"><Icon name="alert" /><span>{error}</span></div> : null}
        <div className="field-row">
          <div className="field">
            <label htmlFor="expense-date">Tanggal</label>
            <input className="input" id="expense-date" type="date" value={date} onChange={(event) => setDate(event.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="expense-category">Kategori</label>
            <select className="select" id="expense-category" value={category} onChange={(event) => setCategory(event.target.value)}>
              {categories.map((item) => <option value={item} key={item}>{item}</option>)}
            </select>
          </div>
        </div>
        <div className="field">
          <label htmlFor="expense-description">Keterangan</label>
          <input className="input" id="expense-description" value={description} onChange={(event) => setDescription(event.target.value)} maxLength={250} placeholder="Contoh: beli deterjen dan pelembut 5 liter" />
        </div>
        <div className="field">
          <label htmlFor="expense-amount">Jumlah</label>
          <div className="input-rp"><span>Rp</span><input id="expense-amount" type="number" min="100" step="500" value={amount} onChange={(event) => setAmount(event.target.value)} placeholder="50000" /></div>
        </div>
        <div className="notice"><Icon name="info" /><span>Pengeluaran akan mengurangi laba bersih pada bulan sesuai tanggal yang dipilih.</span></div>
      </form>
    </Modal>
  );
}
