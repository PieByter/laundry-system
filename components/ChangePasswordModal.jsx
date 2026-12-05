'use client';

import { useState } from 'react';
import Modal from './Modal';
import Icon from './Icon';
import { apiFetch } from '@/lib/client/api';
import { useToast } from './Providers';

export default function ChangePasswordModal({ open, onClose }) {
  const toast = useToast();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  function close(force = false) {
    if (saving && !force) return;
    setCurrent('');
    setNext('');
    setConfirm('');
    setError('');
    onClose();
  }

  async function submit(event) {
    event.preventDefault();
    setError('');
    if (!current || !next) {
      setError('Semua kolom password wajib diisi.');
      return;
    }
    if (next.length < 6) {
      setError('Password baru minimal 6 karakter.');
      return;
    }
    if (next !== confirm) {
      setError('Konfirmasi password tidak cocok.');
      return;
    }
    setSaving(true);
    try {
      await apiFetch('/auth/password', {
        method: 'POST',
        body: { current_password: current, new_password: next, confirm_password: confirm },
      });
      toast('Password berhasil diperbarui.');
      setSaving(false);
      close(true);
    } catch (error_) {
      setError(error_.message);
      setSaving(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={close}
      title="Ubah password"
      subtitle="Gunakan password yang kuat dan mudah Anda ingat."
      size="modal-sm"
      footer={(
        <>
          <button className="btn" type="button" onClick={close} disabled={saving}>Batal</button>
          <button className="btn btn-primary" type="submit" form="change-password-form" disabled={saving}>
            <Icon name="lock" /> {saving ? 'Menyimpan...' : 'Simpan password'}
          </button>
        </>
      )}
    >
      <form id="change-password-form" onSubmit={submit} noValidate>
        {error ? (
          <div className="form-error" role="alert"><Icon name="alert" /><span>{error}</span></div>
        ) : null}
        <div className="field">
          <label htmlFor="password-current">Password saat ini</label>
          <input className="input" id="password-current" type="password" autoComplete="current-password" value={current} onChange={(event) => setCurrent(event.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="password-new">Password baru</label>
          <input className="input" id="password-new" type="password" autoComplete="new-password" value={next} onChange={(event) => setNext(event.target.value)} />
          <div className="field-hint">Minimal 6 karakter.</div>
        </div>
        <div className="field">
          <label htmlFor="password-confirm">Ulangi password baru</label>
          <input className="input" id="password-confirm" type="password" autoComplete="new-password" value={confirm} onChange={(event) => setConfirm(event.target.value)} />
        </div>
        <div className="notice">
          <Icon name="info" />
          <span>Setelah password diubah, sesi login di perangkat lain akan dikeluarkan.</span>
        </div>
      </form>
    </Modal>
  );
}
