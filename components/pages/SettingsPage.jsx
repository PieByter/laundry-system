'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useSession } from '@/components/AppShell';
import { useToast } from '@/components/Providers';
import { InfoNotice, PageHeader } from '@/components/ui';
import Receipt from '@/components/Receipt';
import ChangePasswordModal from '@/components/ChangePasswordModal';
import Icon from '@/components/Icon';
import { apiFetch } from '@/lib/client/api';

const PLACEHOLDERS = ['{nama}', '{kode}', '{total}', '{dibayar}', '{berat}', '{status}', '{toko}', '{alamat_toko}', '{telepon_toko}', '{estimasi}'];

const SAMPLE_ORDER = {
  code: 'LDY-XXXXXX-001',
  created_at: '2026-01-01 10:30:00',
  due_at: '2026-01-03 10:30:00',
  customer_name: 'Pelanggan Setia',
  customer_phone: '0812 3456 7890',
  weight_kg: 3.5,
  subtotal: 35000,
  discount: 0,
  extra_fee: 0,
  total: 35000,
  paid_amount: 35000,
  remaining: 0,
  notes: '',
  items: [{ id: 1, name: 'Cuci Setrika', unit: 'kg', qty: 3.5, price: 10000, subtotal: 35000 }],
  payments: [{ id: 1, method: 'Tunai', amount: 35000 }],
};

export default function SettingsPage() {
  const { user, settings } = useSession();
  const router = useRouter();
  const toast = useToast();
  const [form, setForm] = useState(settings);
  const [saving, setSaving] = useState(false);
  const [passwordOpen, setPasswordOpen] = useState(false);

  useEffect(() => {
    setForm(settings);
  }, [settings]);

  function update(field, value) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  async function save(event) {
    event.preventDefault();
    if (!String(form.store_name || '').trim() || String(form.store_name).trim().length < 2) {
      toast('Nama usaha minimal 2 karakter.', 'warning');
      return;
    }
    setSaving(true);
    try {
      const payload = {};
      for (const field of ['store_name', 'tagline', 'address', 'phone', 'receipt_footer', 'wa_created', 'wa_ready', 'wa_paid']) {
        payload[field] = form[field] || '';
      }
      const result = await apiFetch('/settings', { method: 'PUT', body: payload });
      setForm(result.settings);
      toast('Pengaturan berhasil disimpan.');
      router.refresh();
    } catch (saveError) {
      toast(saveError.message, 'error');
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <PageHeader
        title="Pengaturan"
        subtitle="Atur profil usaha, template pesan WhatsApp, dan ekspor data."
        actions={(
          <button className="btn btn-primary" type="submit" form="settings-form" disabled={saving}>
            <Icon name="check" /> {saving ? 'Menyimpan...' : 'Simpan pengaturan'}
          </button>
        )}
      />

      <div className="settings-grid">
        <form id="settings-form" className="settings-stack" onSubmit={save} noValidate>
          <div className="card">
            <div className="card-head">
              <div><h3>Profil usaha</h3><p>Informasi ini tampil di struk dan pesan pelanggan.</p></div>
            </div>
            <div className="card-body">
              <div className="field-row">
                <div className="field">
                  <label htmlFor="setting-store-name">Nama usaha</label>
                  <input className="input" id="setting-store-name" value={form.store_name || ''} onChange={(event) => update('store_name', event.target.value)} maxLength={80} placeholder="LaundryKu" />
                </div>
                <div className="field">
                  <label htmlFor="setting-tagline">Tagline</label>
                  <input className="input" id="setting-tagline" value={form.tagline || ''} onChange={(event) => update('tagline', event.target.value)} maxLength={120} placeholder="Bersih, wangi, tepat waktu." />
                </div>
              </div>
              <div className="field">
                <label htmlFor="setting-address">Alamat usaha</label>
                <textarea className="textarea" id="setting-address" rows={2} value={form.address || ''} onChange={(event) => update('address', event.target.value)} maxLength={300} placeholder="Alamat lengkap laundry" />
              </div>
              <div className="field">
                <label htmlFor="setting-phone">Telepon / WhatsApp usaha</label>
                <input className="input" id="setting-phone" type="tel" value={form.phone || ''} onChange={(event) => update('phone', event.target.value)} maxLength={30} placeholder="0812-3456-7890" />
              </div>
              <div className="field">
                <label htmlFor="setting-footer">Footer struk</label>
                <textarea className="textarea" id="setting-footer" rows={2} value={form.receipt_footer || ''} onChange={(event) => update('receipt_footer', event.target.value)} maxLength={300} placeholder="Terima kasih telah mempercayakan cucian Anda." />
              </div>
              <InfoNotice>Perubahan nama usaha langsung diterapkan ke sidebar, halaman login, dan struk baru setelah disimpan.</InfoNotice>
            </div>
          </div>

          <div className="card">
            <div className="card-head">
              <div><h3>Template pesan WhatsApp</h3><p>Pesan dibuat otomatis, Anda hanya perlu menekan tombol WhatsApp.</p></div>
            </div>
            <div className="card-body">
              <div className="placeholder-chips" style={{ margin: '0 0 15px' }}>
                {PLACEHOLDERS.map((placeholder) => <span className="placeholder-chip" key={placeholder}>{placeholder}</span>)}
              </div>
              <TemplateField
                id="wa_created"
                label="Order baru diterima"
                hint="Dikirim saat order baru dibuat."
                value={form.wa_created}
                onChange={(value) => update('wa_created', value)}
              />
              <TemplateField
                id="wa_ready"
                label="Cucian siap diambil"
                hint="Ditawarkan saat status cucian diubah menjadi siap diambil."
                value={form.wa_ready}
                onChange={(value) => update('wa_ready', value)}
              />
              <TemplateField
                id="wa_paid"
                label="Konfirmasi pembayaran"
                hint="Dipakai saat mengirim bukti pembayaran sudah diterima."
                value={form.wa_paid}
                onChange={(value) => update('wa_paid', value)}
              />
              <InfoNotice>Contoh: <strong>Halo {'{nama}'}</strong>, cucian dengan kode <strong>{'{kode}'}</strong> sudah siap. Placeholder akan diganti otomatis dengan data pelanggan dan order.</InfoNotice>
            </div>
          </div>
        </form>

        <div className="settings-stack">
          <div className="card">
            <div className="card-head">
              <div><h3>Pratinjau struk</h3><p>Tampilan struk mengikuti profil usaha Anda.</p></div>
            </div>
            <div className="card-body">
              <div className="settings-preview-wrap">
                <div className="receipt-preview">
                  <Receipt order={SAMPLE_ORDER} settings={form} />
                </div>
              </div>
              <div className="field-hint" style={{ marginTop: 10, textAlign: 'center' }}>Pratinjau menggunakan data contoh. Struk asli tercetak 80 mm.</div>
            </div>
          </div>

          <div className="card">
            <div className="card-head">
              <div><h3>Ekspor data</h3><p>Unduh salinan data untuk arsip.</p></div>
            </div>
            <div className="card-body">
              <div className="backup-actions">
                <a className="btn" href="/api/admin/export" download><Icon name="download" /> Unduh data (JSON)</a>
                <div className="backup-note">
                  Berisi pelanggan, transaksi, keuangan, penggajian, pengguna (tanpa password), dan pengaturan. Untuk backup penuh di Vercel, gunakan fitur backup dari dashboard Turso.
                </div>
              </div>
            </div>
          </div>

          <div className="card">
            <div className="card-head">
              <div><h3>Keamanan akun</h3><p>Akun yang sedang masuk: <strong>{user.username}</strong></p></div>
            </div>
            <div className="card-body">
              <div className="backup-actions">
                <button className="btn" type="button" onClick={() => setPasswordOpen(true)}><Icon name="lock" /> Ubah password saya</button>
                <div className="backup-note">Password minimal 6 karakter. Setelah diganti, sesi login di perangkat lain akan dihentikan.</div>
              </div>
            </div>
          </div>

          <div className="card">
            <div className="card-head">
              <div><h3>Tentang sistem</h3><p>Laundry POS versi 2.0 · Next.js</p></div>
            </div>
            <div className="card-body">
              <div className="settings-section-title">Database Turso (libSQL)</div>
              <div className="settings-section-desc">
                Data disimpan pada database Turso agar persisten saat dijalankan di Vercel. Untuk pengembangan lokal, aplikasi memakai file SQLite di folder <code>data/</code>.
              </div>
            </div>
          </div>
        </div>
      </div>

      <ChangePasswordModal open={passwordOpen} onClose={() => setPasswordOpen(false)} />
    </>
  );
}

function TemplateField({ id, label, hint, value, onChange }) {
  return (
    <div className="template-field">
      <div className="field" style={{ marginBottom: 6 }}>
        <label htmlFor={`setting-${id}`}>{label}</label>
        <div className="field-hint">{hint}</div>
      </div>
      <textarea
        className="textarea"
        id={`setting-${id}`}
        rows={4}
        value={value || ''}
        onChange={(event) => onChange(event.target.value)}
        maxLength={3000}
      />
    </div>
  );
}
