'use client';

import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import Icon from './Icon';
import ChangePasswordModal from './ChangePasswordModal';
import { apiFetch } from '@/lib/client/api';
import { avatarClass, initials } from '@/lib/format';
import { useConfirm } from './Providers';

const NAV_SECTIONS = [
  {
    title: 'Operasional',
    items: [
      { href: '/dashboard', label: 'Dashboard', icon: 'dashboard' },
      { href: '/pos', label: 'Kasir', icon: 'cart' },
      { href: '/orders', label: 'Transaksi', icon: 'receipt' },
      { href: '/customers', label: 'Pelanggan', icon: 'users' },
      { href: '/packages', label: 'Paket & Harga', icon: 'box' },
    ],
  },
  {
    title: 'Administrasi',
    adminOnly: true,
    items: [
      { href: '/finance', label: 'Keuangan', icon: 'wallet' },
      { href: '/payroll', label: 'Gaji & Karyawan', icon: 'banknote' },
      { href: '/users', label: 'Pengguna', icon: 'shield' },
      { href: '/settings', label: 'Pengaturan', icon: 'settings' },
    ],
  },
];

const PAGE_META = {
  '/dashboard': { section: 'Operasional', label: 'Dashboard' },
  '/pos': { section: 'Operasional', label: 'Kasir' },
  '/orders': { section: 'Operasional', label: 'Transaksi' },
  '/customers': { section: 'Operasional', label: 'Pelanggan' },
  '/packages': { section: 'Operasional', label: 'Paket & Harga' },
  '/finance': { section: 'Administrasi', label: 'Keuangan' },
  '/payroll': { section: 'Administrasi', label: 'Gaji & Karyawan' },
  '/users': { section: 'Administrasi', label: 'Pengguna' },
  '/settings': { section: 'Administrasi', label: 'Pengaturan' },
};

const SessionContext = createContext(null);

export function useSession() {
  return useContext(SessionContext);
}

export default function AppShell({ user, settings, children }) {
  const pathname = usePathname();
  const confirm = useConfirm();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [passwordOpen, setPasswordOpen] = useState(false);
  const [dateLabel, setDateLabel] = useState('');

  useEffect(() => {
    setDateLabel(new Date().toLocaleDateString('id-ID', {
      weekday: 'short', day: 'numeric', month: 'short', year: 'numeric',
    }));
  }, []);

  useEffect(() => {
    setSidebarOpen(false);
    setUserMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!userMenuOpen) return undefined;
    const close = (event) => {
      if (!event.target.closest('.user-menu-wrap')) setUserMenuOpen(false);
    };
    document.addEventListener('click', close);
    return () => document.removeEventListener('click', close);
  }, [userMenuOpen]);

  useEffect(() => {
    const onResize = () => {
      if (window.innerWidth > 1024) setSidebarOpen(false);
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const meta = PAGE_META[pathname] || PAGE_META['/dashboard'];
  const roleLabel = user.role === 'admin' ? 'Admin' : 'Kasir';
  const sessionValue = useMemo(() => ({ user, settings }), [user, settings]);

  async function logout() {
    setUserMenuOpen(false);
    const confirmed = await confirm({
      title: 'Keluar dari sistem?',
      message: 'Pastikan semua pekerjaan sudah disimpan sebelum keluar.',
      confirmText: 'Ya, keluar',
      cancelText: 'Tetap di sini',
    });
    if (!confirmed) return;
    try {
      await apiFetch('/auth/logout', { method: 'POST' });
    } catch {
      // Ignore and continue to the login page.
    }
    window.location.assign('/login');
  }

  return (
    <SessionContext.Provider value={sessionValue}>
      <div className="app">
        <div
          className={`sidebar-overlay ${sidebarOpen ? 'open' : ''}`.trim()}
          onClick={() => setSidebarOpen(false)}
        />
        <aside className={`sidebar ${sidebarOpen ? 'open' : ''}`.trim()}>
          <div className="sidebar-brand">
            <div className="brand-mark"><Icon name="washer" size={22} /></div>
            <div className="sidebar-brand-text">
              <strong>{settings.store_name || 'LaundryKu'}</strong>
              <span>{settings.tagline || 'Sistem kasir laundry'}</span>
            </div>
            <button className="icon-btn sidebar-close" type="button" aria-label="Tutup menu" onClick={() => setSidebarOpen(false)}>
              <Icon name="x" />
            </button>
          </div>

          <nav className="sidebar-nav" aria-label="Navigasi utama">
            {NAV_SECTIONS.map((section) => {
              if (section.adminOnly && user.role !== 'admin') return null;
              return (
                <div key={section.title}>
                  <div className="nav-section">{section.title}</div>
                  {section.items.map((item) => (
                    <Link
                      className={`nav-item ${pathname === item.href ? 'active' : ''}`.trim()}
                      href={item.href}
                      key={item.href}
                    >
                      <Icon name={item.icon} />
                      <span>{item.label}</span>
                    </Link>
                  ))}
                </div>
              );
            })}
          </nav>

          <div className="sidebar-foot">
            <div className="sidebar-user">
              <div className={`avatar ${avatarClass(user.id)}`}>{initials(user.name)}</div>
              <div className="sidebar-user-text">
                <strong>{user.name}</strong>
                <span>{roleLabel}</span>
              </div>
              <button className="icon-btn icon-btn-dark" type="button" title="Keluar" aria-label="Keluar" onClick={logout}>
                <Icon name="logout" />
              </button>
            </div>
          </div>
        </aside>

        <div className="app-main">
          <header className="topbar">
            <button className="icon-btn topbar-menu" type="button" aria-label="Buka menu" onClick={() => setSidebarOpen(true)}>
              <Icon name="menu" />
            </button>
            <div className="crumb">
              <span>{meta.section}</span>
              <span className="crumb-sep">/</span>
              <strong>{meta.label}</strong>
            </div>

            <div className="topbar-actions">
              <span className="date-chip">{dateLabel}</span>
              <Link href="/pos" className="btn btn-primary btn-sm topbar-cta">
                <Icon name="plus" />
                <span>Order Baru</span>
              </Link>
              <div className="user-menu-wrap">
                <button
                  className="user-menu-btn"
                  type="button"
                  aria-haspopup="true"
                  aria-expanded={userMenuOpen}
                  onClick={(event) => {
                    event.stopPropagation();
                    setUserMenuOpen((open) => !open);
                  }}
                >
                  <span className={`avatar avatar-sm ${avatarClass(user.id)}`}>{initials(user.name)}</span>
                  <span className="user-menu-name">{user.name}</span>
                  <Icon name="chevron-down" className="ico-sm" size={15} />
                </button>
                {userMenuOpen ? (
                  <div className="user-menu">
                    <div className="user-menu-head">
                      <strong>{user.name}</strong>
                      <span>{roleLabel}</span>
                    </div>
                    <button
                      type="button"
                      className="user-menu-item"
                      onClick={() => {
                        setUserMenuOpen(false);
                        setPasswordOpen(true);
                      }}
                    >
                      <Icon name="lock" /> Ubah password
                    </button>
                    <button type="button" className="user-menu-item danger" onClick={logout}>
                      <Icon name="logout" /> Keluar
                    </button>
                  </div>
                ) : null}
              </div>
            </div>
          </header>

          <main className="page">{children}</main>
        </div>
      </div>

      <ChangePasswordModal open={passwordOpen} onClose={() => setPasswordOpen(false)} />
    </SessionContext.Provider>
  );
}
