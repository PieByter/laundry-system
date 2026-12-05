import Link from 'next/link';
import Icon from './Icon';
import {
  PAYMENT_STATUS,
  STATUS,
  avatarClass,
  fmtNumber,
  fmtRp,
  initials,
} from '@/lib/format';

export function PageHeader({ title, subtitle, actions }) {
  return (
    <div className="page-head">
      <div>
        <h1>{title}</h1>
        {subtitle ? <p className="page-subtitle">{subtitle}</p> : null}
      </div>
      {actions ? <div className="page-actions">{actions}</div> : null}
    </div>
  );
}

export function StatusBadge({ status }) {
  const meta = STATUS[status] || { label: status, badge: 'badge-gray' };
  return <span className={`badge ${meta.badge}`}>{meta.label}</span>;
}

export function PaymentBadge({ status }) {
  const meta = PAYMENT_STATUS[status] || { label: status, badge: 'badge-gray' };
  return <span className={`badge ${meta.badge}`}>{meta.label}</span>;
}

export function Avatar({ id, name, size = '' }) {
  return (
    <span className={`avatar ${size} ${avatarClass(id)}`.trim()}>
      {initials(name)}
    </span>
  );
}

export function StatCard({ label, value, iconName, tone = 'teal', note, valueClass = 'sm', href }) {
  const content = (
    <>
      <div className="stat-top">
        <span className="stat-label">{label}</span>
        <span className={`stat-icon ${tone}`}><Icon name={iconName} /></span>
      </div>
      <div className={`stat-value ${valueClass}`}>{value}</div>
      {note ? <div className="stat-note">{note}</div> : null}
    </>
  );
  if (href) return <Link className="stat-card" href={href}>{content}</Link>;
  return <div className="stat-card">{content}</div>;
}

export function EmptyState({ iconName = 'receipt', title, description, action }) {
  return (
    <div className="empty-state">
      <div className="empty-icon"><Icon name={iconName} /></div>
      <h4>{title}</h4>
      {description ? <p>{description}</p> : null}
      {action || null}
    </div>
  );
}

export function LoadingBlock({ label = 'Memuat data...' }) {
  return (
    <div className="loading-screen">
      <span className="spinner" />
      <span>{label}</span>
    </div>
  );
}

export function ErrorBlock({ message, onRetry }) {
  return (
    <div className="empty-state">
      <div className="empty-icon"><Icon name="alert" /></div>
      <h4>Gagal memuat halaman</h4>
      <p>{message}</p>
      {onRetry ? (
        <button className="btn btn-primary" type="button" onClick={onRetry}>
          <Icon name="refresh" /> Coba lagi
        </button>
      ) : null}
    </div>
  );
}

export function FormError({ message }) {
  if (!message) return null;
  return (
    <div className="form-error" role="alert">
      <Icon name="alert" />
      <span>{message}</span>
    </div>
  );
}

export function BarChart({ labels, series, mode = 'currency' }) {
  const maxValue = Math.max(1, ...series.flatMap((item) => item.values.map((value) => Number(value) || 0)));
  return (
    <>
      {series.length > 1 ? (
        <div className="chart-legend">
          {series.map((item, index) => (
            <span className="legend-item" key={item.label}>
              <span className={`legend-dot ${index === 1 ? 'amber' : ''}`} />
              {item.label}
            </span>
          ))}
        </div>
      ) : null}
      <div className="chart-plot">
        {labels.map((label, index) => (
          <div className="chart-col" key={`${label}-${index}`}>
            <div className="chart-bars">
              {series.map((item) => {
                const value = Number(item.values[index]) || 0;
                const height = value > 0 ? Math.max(3, Math.round((value / maxValue) * 100)) : 0;
                const text = mode === 'currency' ? fmtRp(value) : `${fmtNumber(value, 0)} order`;
                return (
                  <div
                    className={`chart-bar ${item.className || ''} ${series.length === 1 ? 'single' : ''}`}
                    style={{ height: `${height}%` }}
                    title={`${label}: ${text}`}
                    key={item.label}
                  />
                );
              })}
            </div>
          </div>
        ))}
      </div>
      <div className="chart-x">
        {labels.map((label, index) => <span key={`${label}-label-${index}`}>{label}</span>)}
      </div>
    </>
  );
}

export function InfoNotice({ children, tone = '' }) {
  return (
    <div className={`notice ${tone}`.trim()}>
      <Icon name="info" />
      <span>{children}</span>
    </div>
  );
}
