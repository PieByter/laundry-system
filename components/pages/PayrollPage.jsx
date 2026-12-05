'use client';

import { useState } from 'react';
import { useApi } from '@/lib/client/useApi';
import { useConfirm, useToast } from '@/components/Providers';
import {
  Avatar,
  EmptyState,
  ErrorBlock,
  LoadingBlock,
  PageHeader,
  StatCard,
} from '@/components/ui';
import Modal from '@/components/Modal';
import Icon from '@/components/Icon';
import { apiFetch } from '@/lib/client/api';
import {
  currentMonthLocal,
  fmtDate,
  fmtMonth,
  fmtNumber,
  fmtRp,
  initials,
} from '@/lib/format';

export default function PayrollPage() {
  const toast = useToast();
  const confirm = useConfirm();
  const [month, setMonth] = useState(currentMonthLocal());
  const { data, loading, error, reload } = useApi(`/payroll/summary?month=${month}`);
  const [employeeModal, setEmployeeModal] = useState(undefined);
  const [payrollModal, setPayrollModal] = useState(undefined);

  if (loading && !data) return <LoadingBlock label="Memuat data gaji..." />;
  if (error && !data) return <ErrorBlock message={error} onRetry={reload} />;
  if (!data) return null;

  const activeEmployees = data.employees.filter((employee) => employee.active);
  const pendingCount = data.payrolls.filter((payroll) => payroll.status === 'pending').length;

  async function updatePayrollStatus(payroll, status) {
    const isPaid = status === 'paid';
    const confirmed = await confirm({
      title: isPaid ? 'Tandai gaji dibayar?' : 'Batalkan pembayaran gaji?',
      message: isPaid
        ? <>Gaji <strong>{payroll.employee_name}</strong> sebesar <strong>{fmtRp(payroll.total)}</strong> akan ditandai sudah dibayar dan masuk laporan keuangan.</>
        : <>Status gaji <strong>{payroll.employee_name}</strong> akan kembali menjadi belum dibayar dan tidak dihitung di laporan keuangan.</>,
      confirmText: isPaid ? 'Ya, sudah dibayar' : 'Ya, batalkan',
      danger: !isPaid,
    });
    if (!confirmed) return;
    try {
      await apiFetch(`/payroll/payrolls/${payroll.id}/status`, { method: 'PATCH', body: { status } });
      toast(isPaid ? 'Gaji berhasil ditandai sudah dibayar.' : 'Pembayaran gaji dibatalkan.');
      reload();
    } catch (statusError) {
      toast(statusError.message, 'error');
    }
  }

  async function deletePayroll(payroll) {
    const confirmed = await confirm({
      title: 'Hapus data gaji?',
      message: <>Data gaji <strong>{payroll.employee_name}</strong> periode <strong>{fmtMonth(payroll.period)}</strong> akan dihapus.</>,
      confirmText: 'Ya, hapus',
      danger: true,
    });
    if (!confirmed) return;
    try {
      await apiFetch(`/payroll/payrolls/${payroll.id}`, { method: 'DELETE' });
      toast('Data gaji berhasil dihapus.');
      reload();
    } catch (deleteError) {
      toast(deleteError.message, 'error');
    }
  }

  async function toggleEmployee(employee) {
    const confirmed = await confirm({
      title: employee.active ? 'Nonaktifkan karyawan?' : 'Aktifkan karyawan?',
      message: employee.active
        ? <><strong>{employee.name}</strong> tidak akan muncul saat membuat penggajian baru. Riwayat gaji tetap tersimpan.</>
        : <><strong>{employee.name}</strong> akan aktif kembali dan bisa dipilih saat membuat penggajian.</>,
      confirmText: employee.active ? 'Ya, nonaktifkan' : 'Ya, aktifkan',
      danger: Boolean(employee.active),
    });
    if (!confirmed) return;
    try {
      await apiFetch(`/payroll/employees/${employee.id}`, {
        method: 'PUT',
        body: {
          name: employee.name,
          phone: employee.phone,
          position: employee.position,
          base_salary: employee.base_salary,
          active: !employee.active,
        },
      });
      toast(employee.active ? 'Karyawan dinonaktifkan.' : 'Karyawan diaktifkan.');
      reload();
    } catch (toggleError) {
      toast(toggleError.message, 'error');
    }
  }

  async function deleteEmployee(employee) {
    const confirmed = await confirm({
      title: 'Hapus karyawan?',
      message: <><strong>{employee.name}</strong> akan dihapus permanen. Karyawan yang sudah memiliki riwayat gaji tidak dapat dihapus.</>,
      confirmText: 'Ya, hapus',
      danger: true,
    });
    if (!confirmed) return;
    try {
      await apiFetch(`/payroll/employees/${employee.id}`, { method: 'DELETE' });
      toast('Karyawan berhasil dihapus.');
      reload();
    } catch (deleteError) {
      toast(deleteError.message, 'error');
    }
  }

  function openNewPayroll() {
    if (!activeEmployees.length) {
      toast('Tambahkan karyawan aktif terlebih dahulu.', 'warning');
      return;
    }
    setPayrollModal(null);
  }

  return (
    <>
      <PageHeader
        title="Gaji & Karyawan"
        subtitle="Kelola data karyawan dan penggajian bulanan. Gaji yang dibayar masuk ke laporan keuangan."
        actions={(
          <>
            <label className="month-picker">
              <Icon name="calendar" size={16} />
              <input type="month" value={month} onChange={(event) => event.target.value && setMonth(event.target.value)} />
            </label>
            <button className="btn" type="button" onClick={() => setEmployeeModal(null)}><Icon name="user-plus" /> Karyawan</button>
            <button className="btn btn-primary" type="button" onClick={openNewPayroll}><Icon name="banknote" /> Buat Penggajian</button>
          </>
        )}
      />

      <div className="stats-grid stats-3">
        <StatCard label="Gaji sudah dibayar" value={fmtRp(data.totals.paid)} iconName="check-circle" tone="teal" note={fmtMonth(month)} />
        <StatCard label="Gaji menunggu pembayaran" value={fmtRp(data.totals.pending)} iconName="clock" tone="amber" note={`${fmtNumber(pendingCount, 0)} penggajian belum dibayar`} />
        <StatCard label="Karyawan aktif" value={fmtNumber(activeEmployees.length, 0)} iconName="users" tone="blue" note={`${fmtNumber(data.employees.length, 0)} karyawan terdaftar`} />
      </div>

      <div className="card" style={{ marginBottom: 17 }}>
        <div className="card-head">
          <div><h3>Penggajian {fmtMonth(month)}</h3><p>Hitung gaji pokok, bonus, dan potongan.</p></div>
          <button className="btn btn-sm btn-primary" type="button" onClick={openNewPayroll}><Icon name="plus" /> Buat gaji</button>
        </div>
        {data.payrolls.length ? (
          <div className="table-wrap">
            <table className="data-table">
              <thead><tr><th>Karyawan</th><th>Rincian</th><th className="num">Total</th><th>Status</th><th /></tr></thead>
              <tbody>
                {data.payrolls.map((payroll) => (
                  <tr key={payroll.id}>
                    <td>
                      <div className="cell-flex">
                        <Avatar id={payroll.employee_id} name={payroll.employee_name} size="avatar-sm" />
                        <div>
                          <div className="cell-main">{payroll.employee_name}</div>
                          <div className="cell-sub">{payroll.position}</div>
                        </div>
                      </div>
                    </td>
                    <td>
                      <div className="cell-sub" style={{ margin: 0 }}>Pokok {fmtRp(payroll.base_amount)}</div>
                      <div className="cell-sub">Bonus {fmtRp(payroll.bonus)} · Potongan {fmtRp(payroll.deduction)}</div>
                      {payroll.note ? <div className="cell-sub">{payroll.note}</div> : null}
                    </td>
                    <td className="num"><span className="cell-main">{fmtRp(payroll.total)}</span></td>
                    <td>
                      {payroll.status === 'paid' ? (
                        <><span className="badge badge-green">Dibayar</span><div className="cell-sub">{fmtDate(payroll.paid_at)}</div></>
                      ) : <span className="badge badge-amber">Belum dibayar</span>}
                    </td>
                    <td className="actions">
                      <div className="row-actions">
                        {payroll.status === 'pending' ? (
                          <>
                            <button className="btn btn-sm btn-primary" type="button" onClick={() => updatePayrollStatus(payroll, 'paid')}>Bayar</button>
                            <button className="icon-action" type="button" title="Edit" onClick={() => setPayrollModal(payroll)}><Icon name="edit" /></button>
                            <button className="icon-action danger" type="button" title="Hapus" onClick={() => deletePayroll(payroll)}><Icon name="trash" /></button>
                          </>
                        ) : (
                          <button className="btn btn-sm" type="button" onClick={() => updatePayrollStatus(payroll, 'pending')}>Batalkan</button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState
            title="Belum ada penggajian"
            description={`Belum ada data gaji untuk ${fmtMonth(month)}.`}
            action={<button className="btn btn-primary" type="button" onClick={openNewPayroll}><Icon name="plus" /> Buat penggajian</button>}
          />
        )}
      </div>

      <div className="card">
        <div className="card-head">
          <div><h3>Data karyawan</h3><p>Karyawan nonaktif tidak muncul saat membuat penggajian baru.</p></div>
          <button className="btn btn-sm" type="button" onClick={() => setEmployeeModal(null)}><Icon name="user-plus" /> Karyawan</button>
        </div>
        {data.employees.length ? (
          <div className="table-wrap">
            <table className="data-table">
              <thead><tr><th>Karyawan</th><th>Jabatan</th><th>Telepon</th><th className="num">Gaji pokok</th><th>Status</th><th /></tr></thead>
              <tbody>
                {data.employees.map((employee) => (
                  <tr key={employee.id}>
                    <td>
                      <div className="cell-flex">
                        <Avatar id={employee.id} name={employee.name} size="avatar-sm" />
                        <div>
                          <div className="cell-main">{employee.name}</div>
                          <div className="cell-sub">{fmtNumber(employee.payroll_count, 0)} riwayat gaji</div>
                        </div>
                      </div>
                    </td>
                    <td>{employee.position}</td>
                    <td>{employee.phone || <span className="muted">—</span>}</td>
                    <td className="num">{fmtRp(employee.base_salary)}</td>
                    <td><span className={`badge ${employee.active ? 'badge-green' : 'badge-gray'}`}>{employee.active ? 'Aktif' : 'Nonaktif'}</span></td>
                    <td className="actions">
                      <div className="row-actions">
                        <button className="icon-action" type="button" title="Edit" onClick={() => setEmployeeModal(employee)}><Icon name="edit" /></button>
                        <button className="icon-action" type="button" title={employee.active ? 'Nonaktifkan' : 'Aktifkan'} onClick={() => toggleEmployee(employee)}>
                          <Icon name={employee.active ? 'x' : 'check'} />
                        </button>
                        {Number(employee.payroll_count) === 0 ? (
                          <button className="icon-action danger" type="button" title="Hapus" onClick={() => deleteEmployee(employee)}><Icon name="trash" /></button>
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
            title="Belum ada karyawan"
            description="Tambahkan data karyawan untuk mulai mencatat gaji."
            action={<button className="btn btn-primary" type="button" onClick={() => setEmployeeModal(null)}><Icon name="user-plus" /> Tambah karyawan</button>}
          />
        )}
      </div>

      {employeeModal !== undefined ? (
        <EmployeeFormModal
          employee={employeeModal}
          onClose={() => setEmployeeModal(undefined)}
          onSaved={reload}
        />
      ) : null}

      {payrollModal !== undefined ? (
        <PayrollFormModal
          employees={data.employees}
          payrolls={data.payrolls}
          month={month}
          payroll={payrollModal}
          onClose={() => setPayrollModal(undefined)}
          onSaved={reload}
        />
      ) : null}
    </>
  );
}

function EmployeeFormModal({ employee, onClose, onSaved }) {
  const toast = useToast();
  const isEdit = Boolean(employee?.id);
  const [name, setName] = useState(employee?.name || '');
  const [position, setPosition] = useState(employee?.position || '');
  const [phone, setPhone] = useState(employee?.phone || '');
  const [salary, setSalary] = useState(String(employee?.base_salary ?? ''));
  const [active, setActive] = useState(employee?.active !== 0);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setError('');
    if (!name.trim()) return setError('Nama karyawan wajib diisi.');
    if (!position.trim()) return setError('Jabatan wajib diisi.');
    setSaving(true);
    try {
      await apiFetch(isEdit ? `/payroll/employees/${employee.id}` : '/payroll/employees', {
        method: isEdit ? 'PUT' : 'POST',
        body: {
          name,
          position,
          phone,
          base_salary: Number(salary) || 0,
          active,
        },
      });
      toast(isEdit ? 'Data karyawan diperbarui.' : 'Karyawan baru ditambahkan.');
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
      title={isEdit ? 'Edit karyawan' : 'Karyawan baru'}
      subtitle="Data ini dipakai untuk penggajian bulanan."
      footer={(
        <>
          <button className="btn" type="button" onClick={onClose} disabled={saving}>Batal</button>
          <button className="btn btn-primary" type="submit" form="employee-form" disabled={saving}>
            <Icon name="check" /> {saving ? 'Menyimpan...' : (isEdit ? 'Simpan perubahan' : 'Tambah karyawan')}
          </button>
        </>
      )}
    >
      <form id="employee-form" onSubmit={submit} noValidate>
        {error ? <div className="form-error"><Icon name="alert" /><span>{error}</span></div> : null}
        <div className="field">
          <label htmlFor="employee-name">Nama karyawan</label>
          <input className="input" id="employee-name" value={name} onChange={(event) => setName(event.target.value)} maxLength={100} placeholder="Nama lengkap" />
        </div>
        <div className="field-row">
          <div className="field">
            <label htmlFor="employee-position">Jabatan</label>
            <input className="input" id="employee-position" value={position} onChange={(event) => setPosition(event.target.value)} maxLength={80} placeholder="Contoh: Tukang cuci" />
          </div>
          <div className="field">
            <label htmlFor="employee-phone">Telepon <span className="muted">(opsional)</span></label>
            <input className="input" id="employee-phone" value={phone} onChange={(event) => setPhone(event.target.value)} maxLength={30} placeholder="08xxxxxxxxxx" />
          </div>
        </div>
        <div className="field">
          <label htmlFor="employee-salary">Gaji pokok per bulan</label>
          <div className="input-rp"><span>Rp</span><input id="employee-salary" type="number" min="0" step="50000" value={salary} onChange={(event) => setSalary(event.target.value)} placeholder="2000000" /></div>
        </div>
        <div className="field">
          <label className="check-row">
            <input type="checkbox" checked={active} onChange={(event) => setActive(event.target.checked)} />
            Karyawan aktif
          </label>
          <div className="field-hint">Karyawan nonaktif tidak muncul saat membuat penggajian baru.</div>
        </div>
      </form>
    </Modal>
  );
}

function PayrollFormModal({ employees, payrolls, month, payroll, onClose, onSaved }) {
  const toast = useToast();
  const isEdit = Boolean(payroll?.id);
  const activeEmployees = employees.filter((employee) => employee.active);
  const usedIds = new Set(payrolls.map((item) => Number(item.employee_id)));
  const available = activeEmployees.filter((employee) => !usedIds.has(Number(employee.id)));
  const targetEmployee = isEdit
    ? employees.find((employee) => Number(employee.id) === Number(payroll.employee_id))
    : available[0];
  const [employeeId, setEmployeeId] = useState(targetEmployee?.id || '');
  const [base, setBase] = useState(String(isEdit ? payroll.base_amount : targetEmployee?.base_salary || 0));
  const [bonus, setBonus] = useState(String(isEdit ? payroll.bonus : 0));
  const [deduction, setDeduction] = useState(String(isEdit ? payroll.deduction : 0));
  const [note, setNote] = useState(payroll?.note || '');
  const [paid, setPaid] = useState(false);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const total = (Number(base) || 0) + (Number(bonus) || 0) - (Number(deduction) || 0);

  function changeEmployee(value) {
    setEmployeeId(value);
    const selected = activeEmployees.find((employee) => Number(employee.id) === Number(value));
    setBase(String(selected?.base_salary || 0));
  }

  async function submit(event) {
    event.preventDefault();
    setError('');
    if (total < 0) return setError('Potongan melebihi gaji pokok ditambah bonus.');
    if (!isEdit && !employeeId) return setError('Pilih karyawan terlebih dahulu.');
    setSaving(true);
    try {
      const body = {
        base_amount: Number(base) || 0,
        bonus: Number(bonus) || 0,
        deduction: Number(deduction) || 0,
        note,
      };
      if (!isEdit) {
        body.employee_id = Number(employeeId);
        body.period = month;
        body.status = paid ? 'paid' : 'pending';
      }
      await apiFetch(isEdit ? `/payroll/payrolls/${payroll.id}` : '/payroll/payrolls', {
        method: isEdit ? 'PUT' : 'POST',
        body,
      });
      toast(isEdit ? 'Data gaji diperbarui.' : 'Penggajian berhasil dibuat.');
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
      title={isEdit ? 'Edit data gaji' : 'Buat penggajian'}
      subtitle={`${fmtMonth(month)} · ${isEdit ? (targetEmployee?.name || '') : `${available.length} karyawan tersedia`}`}
      footer={(
        <>
          <button className="btn" type="button" onClick={onClose} disabled={saving}>Batal</button>
          <button
            className="btn btn-primary"
            type="submit"
            form="payroll-form"
            disabled={saving || (!isEdit && !available.length)}
          >
            <Icon name="check" /> {saving ? 'Menyimpan...' : (isEdit ? 'Simpan perubahan' : 'Buat penggajian')}
          </button>
        </>
      )}
    >
      <div className="modal-note">
        Periode gaji: <strong>{fmtMonth(month)}</strong>{isEdit ? ' · perubahan hanya pada nominal, bukan status pembayaran.' : ''}
      </div>
      {!isEdit && !available.length ? (
        <div className="notice amber" style={{ marginBottom: 15 }}>
          <Icon name="alert" />
          <span>Semua karyawan aktif sudah memiliki data gaji untuk periode ini. Pilih bulan lain atau tambahkan karyawan baru.</span>
        </div>
      ) : null}
      <form id="payroll-form" onSubmit={submit} noValidate>
        {error ? <div className="form-error"><Icon name="alert" /><span>{error}</span></div> : null}
        {isEdit ? (
          <div className="field">
            <label>Karyawan</label>
            <div className="input" style={{ display: 'flex', alignItems: 'center' }}>{targetEmployee?.name} · {targetEmployee?.position}</div>
          </div>
        ) : (
          <div className="field">
            <label htmlFor="payroll-employee">Karyawan</label>
            <select className="select" id="payroll-employee" value={employeeId} onChange={(event) => changeEmployee(event.target.value)} disabled={!available.length}>
              {activeEmployees.map((employee) => {
                const used = usedIds.has(Number(employee.id));
                return (
                  <option value={employee.id} key={employee.id} disabled={used}>
                    {employee.name} — {employee.position}{used ? ' (sudah digaji)' : ''}
                  </option>
                );
              })}
            </select>
          </div>
        )}
        <div className="field-row">
          <div className="field">
            <label htmlFor="payroll-base">Gaji pokok</label>
            <div className="input-rp"><span>Rp</span><input id="payroll-base" type="number" min="0" step="50000" value={base} onChange={(event) => setBase(event.target.value)} /></div>
          </div>
          <div className="field">
            <label htmlFor="payroll-bonus">Bonus</label>
            <div className="input-rp"><span>Rp</span><input id="payroll-bonus" type="number" min="0" step="10000" value={bonus} onChange={(event) => setBonus(event.target.value)} /></div>
          </div>
        </div>
        <div className="field-row">
          <div className="field">
            <label htmlFor="payroll-deduction">Potongan</label>
            <div className="input-rp"><span>Rp</span><input id="payroll-deduction" type="number" min="0" step="10000" value={deduction} onChange={(event) => setDeduction(event.target.value)} /></div>
          </div>
          <div className="field">
            <label>Total diterima</label>
            <div className="input" style={{ display: 'flex', alignItems: 'center', fontWeight: 700 }}>{fmtRp(total)}</div>
          </div>
        </div>
        <div className="field">
          <label htmlFor="payroll-note">Catatan <span className="muted">(opsional)</span></label>
          <input className="input" id="payroll-note" value={note} onChange={(event) => setNote(event.target.value)} maxLength={300} placeholder="Contoh: bonus lembur Minggu ke-2" />
        </div>
        {!isEdit ? (
          <div className="field">
            <label className="check-row">
              <input type="checkbox" checked={paid} onChange={(event) => setPaid(event.target.checked)} />
              Langsung tandai sudah dibayar
            </label>
            <div className="field-hint">Jika dicentang, gaji langsung dihitung sebagai pengeluaran di laporan keuangan.</div>
          </div>
        ) : null}
      </form>
    </Modal>
  );
}
