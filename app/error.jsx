'use client';

import Icon from '@/components/Icon';

export default function ErrorPage({ error, reset }) {
  return (
    <div className="login-panel" style={{ minHeight: '100vh' }}>
      <div className="login-card" style={{ textAlign: 'center' }}>
        <div className="empty-icon" style={{ margin: '0 auto 14px' }}><Icon name="alert" /></div>
        <h2 style={{ fontSize: 22, fontWeight: 800, marginBottom: 6 }}>Terjadi kesalahan</h2>
        <p style={{ color: 'var(--muted)', fontSize: 12.5, lineHeight: 1.6, marginBottom: 18 }}>
          {error?.message || 'Sistem tidak dapat memuat halaman ini.'}
        </p>
        <div style={{ display: 'flex', gap: 8, justifyContent: 'center' }}>
          <button className="btn" type="button" onClick={() => window.location.reload()}><Icon name="refresh" /> Muat ulang</button>
          <button className="btn btn-primary" type="button" onClick={reset}>Coba lagi</button>
        </div>
      </div>
    </div>
  );
}
