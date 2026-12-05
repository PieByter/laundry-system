import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="login-panel" style={{ minHeight: '100vh' }}>
      <div className="login-card" style={{ textAlign: 'center' }}>
        <div className="eyebrow">404</div>
        <h2 style={{ fontSize: 24, fontWeight: 800, margin: '8px 0' }}>Halaman tidak ditemukan</h2>
        <p style={{ color: 'var(--muted)', fontSize: 12.5, marginBottom: 18 }}>Tautan yang Anda buka tidak tersedia atau sudah dipindahkan.</p>
        <Link className="btn btn-primary" href="/dashboard">Kembali ke dashboard</Link>
      </div>
    </div>
  );
}
