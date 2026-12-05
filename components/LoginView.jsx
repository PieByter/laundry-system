'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Icon from './Icon';
import { apiFetch } from '@/lib/client/api';

export default function LoginView({ info, dbError = '' }) {
  const router = useRouter();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setError('');
    if (!username.trim() || !password) {
      setError('Username dan password wajib diisi.');
      return;
    }
    setLoading(true);
    try {
      await apiFetch('/auth/login', { method: 'POST', body: { username: username.trim(), password } });
      router.replace('/dashboard');
      router.refresh();
    } catch (submitError) {
      setError(submitError.message);
      setLoading(false);
    }
  }

  return (
    <div className="login-view">
      <section className="login-brand">
        <div className="login-brand-top">
          <div className="brand-mark brand-mark-lg"><Icon name="washer" size={27} /></div>
          <div className="login-brand-name">
            <strong>{info.store_name || 'LaundryKu'}</strong>
            <span>{info.tagline || 'Bersih, wangi, tepat waktu.'}</span>
          </div>
        </div>
        <div className="login-hero">
          <span className="eyebrow eyebrow-light">Sistem kasir &amp; manajemen</span>
          <h1>Laundry rapi.<br />Bisnis makin ringan.</h1>
          <p>Catat cucian, kabari pelanggan, dan pantau keuntungan dalam satu tempat.</p>
          <ul className="login-features">
            <li><span className="feature-dot" />Order kiloan &amp; satuan dengan struk</li>
            <li><span className="feature-dot" />Notifikasi WhatsApp sekali klik</li>
            <li><span className="feature-dot" />Laporan keuangan, gaji, dan laba bersih</li>
          </ul>
        </div>
        <div className="login-brand-art" aria-hidden="true">
          <div className="art-ring art-ring-1" />
          <div className="art-ring art-ring-2" />
          <div className="art-bubble art-bubble-1" />
          <div className="art-bubble art-bubble-2" />
          <div className="art-washer"><Icon name="washer" size={84} strokeWidth={1.15} /></div>
        </div>
        <div className="login-brand-foot">
          <span>{info.phone || ''}</span>
          <span>{info.address || ''}</span>
        </div>
      </section>

      <section className="login-panel">
        <div className="login-card">
          <div className="login-mobile-brand">
            <div className="brand-mark"><Icon name="washer" size={22} /></div>
            <strong>{info.store_name || 'LaundryKu'}</strong>
          </div>
          <div className="login-heading">
            <span className="eyebrow">Selamat datang</span>
            <h2>Masuk ke dashboard</h2>
            <p>Gunakan akun yang diberikan admin toko.</p>
          </div>

          {dbError ? (
            <div className="form-error" role="alert">
              <Icon name="alert" />
              <span>{dbError}</span>
            </div>
          ) : null}

          <form onSubmit={submit} noValidate>
            <div className="field">
              <label htmlFor="login-username">Username</label>
              <div className="input-wrap">
                <Icon name="user" className="input-ico" size={17} />
                <input
                  id="login-username"
                  className="input"
                  type="text"
                  autoComplete="username"
                  placeholder="Masukkan username"
                  value={username}
                  onChange={(event) => setUsername(event.target.value)}
                  autoFocus
                />
              </div>
            </div>
            <div className="field">
              <label htmlFor="login-password">Password</label>
              <div className="input-wrap">
                <Icon name="lock" className="input-ico" size={17} />
                <input
                  id="login-password"
                  className="input"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder="Masukkan password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                />
                <button
                  className="input-action"
                  type="button"
                  onClick={() => setShowPassword((shown) => !shown)}
                  aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                >
                  {showPassword ? 'Sembunyikan' : 'Lihat'}
                </button>
              </div>
            </div>
            {error ? (
              <div className="form-error" role="alert">
                <Icon name="alert" />
                <span>{error}</span>
              </div>
            ) : null}
            <button type="submit" className="btn btn-primary btn-block btn-lg" disabled={loading}>
              {loading ? <><span className="spinner spinner-sm" /> Memeriksa...</> : 'Masuk'}
            </button>
          </form>
          <p className="login-help">Lupa password? Hubungi admin toko untuk pengaturan ulang.</p>
        </div>
        <p className="login-copyright">© {new Date().getFullYear()} {info.store_name || 'LaundryKu'} · Sistem Laundry</p>
      </section>
    </div>
  );
}
