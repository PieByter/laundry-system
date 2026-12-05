'use client';

import { useState } from 'react';
import Modal from './Modal';
import Icon from './Icon';
import { apiFetch } from '@/lib/client/api';
import { useToast } from './Providers';

export default function CustomerFormModal({ customer = null, onClose, onSaved }) {
  const toast = useToast();
  const isEdit = Boolean(customer?.id);
  const [name, setName] = useState(customer?.name || '');
  const [phone, setPhone] = useState(customer?.phone || '');
  const [address, setAddress] = useState(customer?.address || '');
  const [notes, setNotes] = useState(customer?.notes || '');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setError('');
    if (!name.trim()) return setError('Nama pelanggan wajib diisi.');
    if (!phone.trim()) return setError('Nomor telepon wajib diisi.');
    if (!address.trim()) return setError('Alamat wajib diisi.');
    setSaving(true);
    try {
      const result = await apiFetch(isEdit ? `/customers/${customer.id}` : '/customers', {
        method: isEdit ? 'PUT' : 'POST',
        body: { name, phone, address, notes },
      });
      toast(isEdit ? 'Data pelanggan berhasil diperbarui.' : 'Pelanggan baru berhasil ditambahkan.');
      onSaved?.(result.customer);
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
      title={isEdit ? 'Edit pelanggan' : 'Pelanggan baru'}
      subtitle="Data pelanggan dipakai untuk nota dan notifikasi WhatsApp."
      footer={(
        <>
          <button className="btn" type="button" onClick={onClose} disabled={saving}>Batal</button>
          <button className="btn btn-primary" type="submit" form="customer-form" disabled={saving}>
            <Icon name="check" /> {saving ? 'Menyimpan...' : (isEdit ? 'Simpan perubahan' : 'Tambah pelanggan')}
          </button>
        </>
      )}
    >
      <form id="customer-form" onSubmit={submit} noValidate>
        {error ? <div className="form-error"><Icon name="alert" /><span>{error}</span></div> : null}
        <div className="field">
          <label htmlFor="customer-name">Nama pelanggan</label>
          <input className="input" id="customer-name" value={name} onChange={(event) => setName(event.target.value)} maxLength={100} placeholder="Nama lengkap" />
        </div>
        <div className="field">
          <label htmlFor="customer-phone">Nomor telepon / WhatsApp</label>
          <input className="input" id="customer-phone" value={phone} onChange={(event) => setPhone(event.target.value)} type="tel" maxLength={30} placeholder="Contoh: 0812 3456 7890" />
          <div className="field-hint">Dipakai untuk mengirim kabar via WhatsApp.</div>
        </div>
        <div className="field">
          <label htmlFor="customer-address">Alamat</label>
          <textarea className="textarea" id="customer-address" value={address} onChange={(event) => setAddress(event.target.value)} maxLength={300} placeholder="Alamat lengkap pelanggan" />
        </div>
        <div className="field">
          <label htmlFor="customer-notes">Catatan <span className="muted">(opsional)</span></label>
          <textarea className="textarea" id="customer-notes" value={notes} onChange={(event) => setNotes(event.target.value)} maxLength={500} placeholder="Contoh: pelanggan langganan, alergi pewangi" />
        </div>
      </form>
    </Modal>
  );
}
