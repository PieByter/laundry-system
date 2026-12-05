'use client';

import { useState } from 'react';
import { useApi } from '@/lib/client/useApi';
import { useSession } from '@/components/AppShell';
import { useConfirm, useToast } from '@/components/Providers';
import { Avatar, ErrorBlock, LoadingBlock, PageHeader } from '@/components/ui';
import Modal from '@/components/Modal';
import Icon from '@/components/Icon';
import { apiFetch } from '@/lib/client/api';
import { fmtDate } from '@/lib/format';

export default function UsersPage() {
  const { user: sessionUser } = useSession();
  const toast = useToast();
  const confirm = useConfirm();
  const { data, loading, error, reload } = useApi('/users');
  const [formUser, setFormUser] = useState(undefined);
  const [resetUser, setResetUser] = useState(null);

  if (loading && !data) return <LoadingBlock label="Memuat pengguna..." />;
  if (error && !data) return <ErrorBlock message={error} onRetry={reload} />;
  if (!data) return null;

  const users = data.users;
  const selfId = Number(sessionUser.id);

  async function toggleUser(user) {
    const confirmed = await confirm({
      title: user.active ? 'Nonaktifkan pengguna?' : 'Aktifkan pengguna?',
      message: user.active
        ? <><strong>{user.name}</strong> tidak akan bisa masuk ke sistem. Sesi login yang sedang berjalan akan langsung dihentikan.</>
        : <><strong>{user.name}</strong> akan bisa masuk kembali menggunakan password yang ada.</>,
      confirmText: user.active ? 'Ya, nonaktifkan' : 'Ya, aktifkan',
      danger: Boolean(user.active),
    });
    if (!confirmed) return;
    try {
      await apiFetch(`/users/${user.id}`, {
        method: 'PUT',
        body: { name: user.name, role: user.role, active: !user.active },
      });
      toast(user.active ? 'Pengguna dinonaktifkan.' : 'Pengguna diaktifkan.');
      reload();
    } catch (toggleError) {
      toast(toggleError.message, 'error');
    }
  }

  return (
    <>
      <PageHeader
        title="Pengguna"
        subtitle="Kelola akses admin dan kasir. Hanya admin yang bisa membuka halaman keuangan, gaji, pengguna, dan pengaturan."
        actions={<button className="btn btn-primary" type="button" onClick={() => setFormUser(null)}><Icon name="user-plus" /> Pengguna Baru</button>}
      />

      <div className="card">
        <div className="card-head">
          <div><h3>Akun pengguna</h3><p>{users.length} akun terdaftar di sistem.</p></div>
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <thead><tr><th>Nama</th><th>Username</th><th>Role</th><th>Status</th><th>Dibuat</th><th /></tr></thead>
            <tbody>
              {users.map((user) => (
                <tr key={user.id}>
                  <td>
                    <div className="cell-flex">
                      <Avatar id={user.id} name={user.name} size="avatar-sm" />
                      <div>
                        <div className="cell-main">{user.name}{Number(user.id) === selfId ? <span className="muted small"> (Anda)</span> : null}</div>
                        <div className="cell-sub">{user.role === 'admin' ? 'Akses penuh' : 'Akses kasir'}</div>
                      </div>
                    </div>
                  </td>
                  <td><span className="code-chip">{user.username}</span></td>
                  <td><span className={`role-badge ${user.role}`}>{user.role === 'admin' ? 'Admin' : 'Kasir'}</span></td>
                  <td><span className={`badge ${user.active ? 'badge-green' : 'badge-gray'}`}>{user.active ? 'Aktif' : 'Nonaktif'}</span></td>
                  <td>{fmtDate(user.created_at)}</td>
                  <td className="actions">
                    <div className="row-actions">
                      <button className="icon-action" type="button" title="Edit" onClick={() => setFormUser(user)}><Icon name="edit" /></button>
                      {Number(user.id) !== selfId ? (
                        <button className="icon-action" type="button" title="Atur ulang password" onClick={() => setResetUser(user)}><Icon name="lock" /></button>
                      ) : null}
                      {Number(user.id) !== selfId ? (
                        <button
                          className={`icon-action ${user.active ? 'danger' : ''}`.trim()}
                          type="button"
                          title={user.active ? 'Nonaktifkan' : 'Aktifkan'}
                          onClick={() => toggleUser(user)}
                        >
                          <Icon name={user.active ? 'x' : 'check'} />
                        </button>
                      ) : null}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="notice" style={{ marginTop: 16 }}>
        <Icon name="shield" />
        <span><strong>Admin</strong> dapat mengakses seluruh fitur termasuk keuangan, gaji, pengaturan, dan pembatalan transaksi. <strong>Kasir</strong> hanya dapat mengelola order, pembayaran, pelanggan, dan melihat daftar harga.</span>
      </div>

      {formUser !== undefined ? (
        <UserFormModal
          user={formUser}
          selfId={selfId}
          onClose={() => setFormUser(undefined)}
          onSaved={reload}
        />
      ) : null}

      {resetUser ? (
        <ResetPasswordModal user={resetUser} onClose={() => setResetUser(null)} />
      ) : null}
    </>
  );
}

function UserFormModal({ user, selfId, onClose, onSaved }) {
  const toast = useToast();
  const isEdit = Boolean(user?.id);
  const isSelf = isEdit && Number(user.id) === Number(selfId);
  const [name, setName] = useState(user?.name || '');
  const [username, setUsername] = useState(user?.username || '');
  const [role, setRole] = useState(user?.role || 'kasir');
  const [password, setPassword] = useState('');
  const [active, setActive] = useState(user ? Boolean(user.active) : true);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setError('');
    if (!name.trim()) return setError('Nama lengkap wajib diisi.');
    if (!isEdit && !username.trim()) return setError('Username wajib diisi.');
    if (!isEdit && password.length < 6) return setError('Password minimal 6 karakter.');
    setSaving(true);
    try {
      const body = isEdit
        ? { name, role: isSelf ? user.role : role, active: isSelf ? true : active }
        : { name, username, role, password };
      await apiFetch(isEdit ? `/users/${user.id}` : '/users', {
        method: isEdit ? 'PUT' : 'POST',
        body,
      });
      toast(isEdit ? 'Data pengguna diperbarui.' : 'Pengguna baru berhasil dibuat.');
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
      title={isEdit ? 'Edit pengguna' : 'Pengguna baru'}
      subtitle={isEdit ? `Akun ${user.username}` : 'Buat akun admin atau kasir.'}
      size="modal-sm"
      footer={(
        <>
          <button className="btn" type="button" onClick={onClose} disabled={saving}>Batal</button>
          <button className="btn btn-primary" type="submit" form="user-form" disabled={saving}>
            <Icon name="check" /> {saving ? 'Menyimpan...' : (isEdit ? 'Simpan perubahan' : 'Tambah pengguna')}
          </button>
        </>
      )}
    >
      <form id="user-form" onSubmit={submit} noValidate>
        {error ? <div className="form-error"><Icon name="alert" /><span>{error}</span></div> : null}
        <div className="field">
          <label htmlFor="user-name">Nama lengkap</label>
          <input className="input" id="user-name" value={name} onChange={(event) => setName(event.target.value)} maxLength={100} placeholder="Nama pengguna" />
        </div>
        {isEdit ? (
          <div className="field">
            <label>Username</label>
            <div className="input" style={{ display: 'flex', alignItems: 'center', color: 'var(--muted)' }}>{user.username}</div>
          </div>
        ) : (
          <div className="field">
            <label htmlFor="user-username">Username</label>
            <input className="input" id="user-username" value={username} onChange={(event) => setUsername(event.target.value)} maxLength={30} placeholder="Contoh: kasir2" autoComplete="off" />
            <div className="field-hint">Huruf kecil, angka, titik, garis bawah, atau tanda hubung.</div>
          </div>
        )}
        <div className="field-row">
          <div className="field">
            <label htmlFor="user-role">Role</label>
            <select className="select" id="user-role" value={isSelf ? user.role : role} onChange={(event) => setRole(event.target.value)} disabled={isSelf}>
              <option value="kasir">Kasir</option>
              <option value="admin">Admin</option>
            </select>
          </div>
          {isEdit ? (
            <div className="field">
              <label>Status akun</label>
              <label className="check-row" style={{ height: 42 }}>
                <input type="checkbox" checked={isSelf ? true : active} onChange={(event) => setActive(event.target.checked)} disabled={isSelf} />
                Aktif
              </label>
            </div>
          ) : null}
        </div>
        {!isEdit ? (
          <div className="field">
            <label htmlFor="user-password">Password awal</label>
            <input className="input" id="user-password" type="password" value={password} onChange={(event) => setPassword(event.target.value)} minLength={6} autoComplete="new-password" placeholder="Minimal 6 karakter" />
          </div>
        ) : null}
        {isSelf ? <div className="notice amber"><Icon name="info" /><span>Anda tidak dapat menurunkan role atau menonaktifkan akun sendiri.</span></div> : null}
      </form>
    </Modal>
  );
}

function ResetPasswordModal({ user, onClose }) {
  const toast = useToast();
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setError('');
    if (password.length < 6) return setError('Password minimal 6 karakter.');
    setSaving(true);
    try {
      await apiFetch(`/users/${user.id}/password`, { method: 'POST', body: { password } });
      toast(`Password ${user.name} berhasil diatur ulang.`);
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
      title="Atur ulang password"
      subtitle={user.username}
      size="modal-sm"
      footer={(
        <>
          <button className="btn" type="button" onClick={onClose} disabled={saving}>Batal</button>
          <button className="btn btn-primary" type="submit" form="reset-form" disabled={saving}>
            <Icon name="lock" /> {saving ? 'Menyimpan...' : 'Simpan password'}
          </button>
        </>
      )}
    >
      <form id="reset-form" onSubmit={submit} noValidate>
        {error ? <div className="form-error"><Icon name="alert" /><span>{error}</span></div> : null}
        <div className="modal-note">
          Atur ulang password untuk <strong>{user.name}</strong> ({user.username}). Semua sesi login pengguna ini akan dihentikan.
        </div>
        <div className="field">
          <label htmlFor="reset-password">Password baru</label>
          <input className="input" id="reset-password" type="password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Minimal 6 karakter" autoComplete="new-password" />
        </div>
      </form>
    </Modal>
  );
}
