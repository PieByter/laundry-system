'use client';

import { useState } from 'react';
import { useApi } from '@/lib/client/useApi';
import { useSession } from '@/components/AppShell';
import { useConfirm, useToast } from '@/components/Providers';
import { EmptyState, ErrorBlock, LoadingBlock, PageHeader } from '@/components/ui';
import Modal from '@/components/Modal';
import Icon from '@/components/Icon';
import { apiFetch } from '@/lib/client/api';
import { fmtNumber, fmtRp } from '@/lib/format';

export default function PackagesPage() {
  const { user } = useSession();
  const toast = useToast();
  const confirm = useConfirm();
  const isAdmin = user.role === 'admin';
  const { data, loading, error, reload } = useApi(isAdmin ? '/packages?all=1' : '/packages');
  const [formPackage, setFormPackage] = useState(undefined);
  const [busyId, setBusyId] = useState(null);

  const packages = data?.packages || [];
  const kiloan = packages.filter((pkg) => pkg.unit === 'kg');
  const satuan = packages.filter((pkg) => pkg.unit === 'pcs');

  async function toggle(pkg) {
    setBusyId(pkg.id);
    try {
      await apiFetch(`/packages/${pkg.id}`, {
        method: 'PUT',
        body: {
          name: pkg.name,
          unit: pkg.unit,
          price: pkg.price,
          duration_hours: pkg.duration_hours,
          description: pkg.description,
          active: !pkg.active,
        },
      });
      toast(pkg.active ? 'Paket dinonaktifkan.' : 'Paket diaktifkan kembali.');
      reload();
    } catch (toggleError) {
      toast(toggleError.message, 'error');
    } finally {
      setBusyId(null);
    }
  }

  async function remove(pkg) {
    const confirmed = await confirm({
      title: 'Hapus paket?',
      message: <>Paket <strong>{pkg.name}</strong> akan dihapus permanen. Paket yang sudah dipakai transaksi tidak dapat dihapus.</>,
      confirmText: 'Ya, hapus',
      danger: true,
    });
    if (!confirmed) return;
    try {
      await apiFetch(`/packages/${pkg.id}`, { method: 'DELETE' });
      toast('Paket berhasil dihapus.');
      reload();
    } catch (deleteError) {
      toast(deleteError.message, 'error');
    }
  }

  if (loading && !data) return <LoadingBlock label="Memuat daftar harga..." />;
  if (error && !data) return <ErrorBlock message={error} onRetry={reload} />;

  return (
    <>
      <PageHeader
        title="Paket & Harga"
        subtitle="Atur daftar layanan, harga, dan estimasi pengerjaan laundry."
        actions={isAdmin ? <button className="btn btn-primary" type="button" onClick={() => setFormPackage(null)}><Icon name="plus" /> Paket Baru</button> : null}
      />

      {!isAdmin ? (
        <div className="notice" style={{ marginBottom: 16 }}>
          <Icon name="info" />
          <span>Daftar harga hanya dapat diubah oleh admin. Hubungi admin jika ada perubahan harga.</span>
        </div>
      ) : null}

      {packages.length ? (
        <div className="package-groups">
          {kiloan.length ? (
            <div>
              <div className="package-group-title"><Icon name="scale" size={14} /> Layanan kiloan ({kiloan.length})</div>
              <div className="package-page-grid">
                {kiloan.map((pkg) => (
                  <PackageCard
                    key={pkg.id}
                    pkg={pkg}
                    isAdmin={isAdmin}
                    busy={busyId === pkg.id}
                    onEdit={() => setFormPackage(pkg)}
                    onToggle={() => toggle(pkg)}
                    onDelete={() => remove(pkg)}
                  />
                ))}
              </div>
            </div>
          ) : null}
          {satuan.length ? (
            <div style={{ marginTop: 20 }}>
              <div className="package-group-title"><Icon name="shirt" size={14} /> Layanan satuan ({satuan.length})</div>
              <div className="package-page-grid">
                {satuan.map((pkg) => (
                  <PackageCard
                    key={pkg.id}
                    pkg={pkg}
                    isAdmin={isAdmin}
                    busy={busyId === pkg.id}
                    onEdit={() => setFormPackage(pkg)}
                    onToggle={() => toggle(pkg)}
                    onDelete={() => remove(pkg)}
                  />
                ))}
              </div>
            </div>
          ) : null}
        </div>
      ) : (
        <div className="card">
          <EmptyState
            iconName="box"
            title="Belum ada paket layanan"
            description="Tambahkan paket pertama dengan harga dan estimasi pengerjaan."
            action={isAdmin ? <button className="btn btn-primary" type="button" onClick={() => setFormPackage(null)}><Icon name="plus" /> Tambah paket</button> : null}
          />
        </div>
      )}

      {formPackage !== undefined ? (
        <PackageFormModal
          pkg={formPackage}
          onClose={() => setFormPackage(undefined)}
          onSaved={reload}
        />
      ) : null}
    </>
  );
}

function PackageCard({ pkg, isAdmin, busy, onEdit, onToggle, onDelete }) {
  const isKg = pkg.unit === 'kg';
  return (
    <div className={`package-card ${pkg.active ? '' : 'inactive'}`.trim()}>
      <div className="package-card-top">
        <span className="package-card-icon"><Icon name={isKg ? 'scale' : 'shirt'} /></span>
        <span className={`badge ${pkg.active ? 'badge-green' : 'badge-gray'}`}>{pkg.active ? 'Aktif' : 'Nonaktif'}</span>
      </div>
      <h3>{pkg.name}</h3>
      <p>{pkg.description || 'Layanan laundry'}</p>
      <div className="package-price-row">
        <span className="package-price">{fmtRp(pkg.price)} <small>/{isKg ? 'kg' : 'pcs'}</small></span>
        <span className="badge badge-gray badge-plain"><Icon name="clock" size={11} /> {pkg.duration_hours} jam</span>
      </div>
      <div className="package-meta">
        <span><Icon name="receipt" size={11} /> Dipakai {fmtNumber(pkg.used_count, 0)}x</span>
        <span>{isKg ? 'Harga per kilogram' : 'Harga per satuan'}</span>
      </div>
      {isAdmin ? (
        <div className="package-card-actions">
          <button className="btn btn-sm" type="button" onClick={onEdit}><Icon name="edit" /> Edit</button>
          <button className="btn btn-sm" type="button" onClick={onToggle} disabled={busy}>
            <Icon name="check-circle" /> {busy ? '...' : (pkg.active ? 'Nonaktifkan' : 'Aktifkan')}
          </button>
          {Number(pkg.used_count) === 0 ? (
            <button className="btn btn-sm btn-danger-soft" type="button" onClick={onDelete} aria-label="Hapus paket"><Icon name="trash" /></button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

function PackageFormModal({ pkg, onClose, onSaved }) {
  const toast = useToast();
  const isEdit = Boolean(pkg?.id);
  const [name, setName] = useState(pkg?.name || '');
  const [unit, setUnit] = useState(pkg?.unit || 'kg');
  const [price, setPrice] = useState(String(pkg?.price ?? ''));
  const [duration, setDuration] = useState(String(pkg?.duration_hours ?? 48));
  const [description, setDescription] = useState(pkg?.description || '');
  const [active, setActive] = useState(pkg?.active !== 0);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setError('');
    if (!name.trim()) return setError('Nama layanan wajib diisi.');
    if (!Number(price) || Number(price) < 100) return setError('Harga minimal Rp 100.');
    if (!Number(duration) || Number(duration) < 1) return setError('Estimasi pengerjaan minimal 1 jam.');
    setSaving(true);
    try {
      await apiFetch(isEdit ? `/packages/${pkg.id}` : '/packages', {
        method: isEdit ? 'PUT' : 'POST',
        body: {
          name,
          unit,
          price: Number(price),
          duration_hours: Number(duration),
          description,
          active,
        },
      });
      toast(isEdit ? 'Paket layanan diperbarui.' : 'Paket layanan baru ditambahkan.');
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
      title={isEdit ? 'Edit paket layanan' : 'Paket layanan baru'}
      subtitle="Atur harga dan estimasi pengerjaan."
      footer={(
        <>
          <button className="btn" type="button" onClick={onClose} disabled={saving}>Batal</button>
          <button className="btn btn-primary" type="submit" form="package-form" disabled={saving}>
            <Icon name="check" /> {saving ? 'Menyimpan...' : (isEdit ? 'Simpan perubahan' : 'Tambah paket')}
          </button>
        </>
      )}
    >
      <form id="package-form" onSubmit={submit} noValidate>
        {error ? <div className="form-error"><Icon name="alert" /><span>{error}</span></div> : null}
        <div className="field">
          <label htmlFor="package-name">Nama layanan</label>
          <input className="input" id="package-name" value={name} onChange={(event) => setName(event.target.value)} maxLength={100} placeholder="Contoh: Cuci Kering Lipat" />
        </div>
        <div className="field-row">
          <div className="field">
            <label htmlFor="package-unit">Satuan</label>
            <select className="select" id="package-unit" value={unit} onChange={(event) => setUnit(event.target.value)}>
              <option value="kg">Per kilogram (kg)</option>
              <option value="pcs">Per satuan (pcs)</option>
            </select>
          </div>
          <div className="field">
            <label htmlFor="package-price">Harga</label>
            <div className="input-rp"><span>Rp</span><input id="package-price" type="number" min="100" step="500" value={price} onChange={(event) => setPrice(event.target.value)} placeholder="8000" /></div>
          </div>
        </div>
        <div className="field-row">
          <div className="field">
            <label htmlFor="package-duration">Estimasi selesai (jam)</label>
            <input className="input" id="package-duration" type="number" min="1" max="720" value={duration} onChange={(event) => setDuration(event.target.value)} />
          </div>
          <div className="field">
            <label>Status</label>
            <label className="check-row" style={{ height: 42 }}>
              <input type="checkbox" checked={active} onChange={(event) => setActive(event.target.checked)} />
              Aktif dan bisa dipilih di kasir
            </label>
          </div>
        </div>
        <div className="field">
          <label htmlFor="package-description">Deskripsi <span className="muted">(opsional)</span></label>
          <textarea className="textarea" id="package-description" value={description} onChange={(event) => setDescription(event.target.value)} maxLength={300} placeholder="Contoh: dicuci, dikeringkan, dan dilipat rapi" />
        </div>
        <div className="notice"><Icon name="info" /><span>Harga baru hanya berlaku untuk transaksi berikutnya. Transaksi lama tetap memakai harga saat order dibuat.</span></div>
      </form>
    </Modal>
  );
}
