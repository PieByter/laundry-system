'use client';

import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import Modal from './Modal';
import Icon from './Icon';

const ToastContext = createContext(null);
const ConfirmContext = createContext(null);

export function useToast() {
  return useContext(ToastContext);
}

export function useConfirm() {
  return useContext(ConfirmContext);
}

export default function AppProviders({ children }) {
  const [toasts, setToasts] = useState([]);
  const [confirmState, setConfirmState] = useState(null);
  const counter = useRef(0);

  const removeToast = useCallback((id) => {
    setToasts((current) => current.filter((toast) => toast.id !== id));
  }, []);

  const toast = useCallback((message, type = 'success', title = '') => {
    counter.current += 1;
    const id = counter.current;
    const meta = {
      success: { icon: 'check-circle', title: 'Berhasil' },
      error: { icon: 'alert', title: 'Gagal' },
      warning: { icon: 'alert', title: 'Perhatian' },
      info: { icon: 'info', title: 'Info' },
    }[type] || { icon: 'info', title: 'Info' };
    setToasts((current) => [...current, { id, message, type, title: title || meta.title, icon: meta.icon }]);
    setTimeout(() => removeToast(id), 4600);
  }, [removeToast]);

  const confirm = useCallback((options) => {
    return new Promise((resolve) => {
      setConfirmState((previous) => {
        previous?.resolve(false);
        return { ...options, resolve };
      });
    });
  }, []);

  const finishConfirm = useCallback((value) => {
    setConfirmState((current) => {
      current?.resolve(value);
      return null;
    });
  }, []);

  const toastValue = useMemo(() => toast, [toast]);
  const confirmValue = useMemo(() => confirm, [confirm]);

  return (
    <ToastContext.Provider value={toastValue}>
      <ConfirmContext.Provider value={confirmValue}>
        {children}
        <div className="toast-root" aria-live="polite">
          {toasts.map((item) => (
            <div className={`toast ${item.type}`} key={item.id}>
              <div className="toast-icon"><Icon name={item.icon} /></div>
              <div className="toast-content">
                <strong>{item.title}</strong>
                <span>{item.message}</span>
              </div>
              <button className="toast-close" type="button" aria-label="Tutup" onClick={() => removeToast(item.id)}>
                <Icon name="x" />
              </button>
            </div>
          ))}
        </div>

        {confirmState ? (
          <Modal
            open
            top
            size="modal-sm"
            title={confirmState.title || 'Konfirmasi'}
            onClose={() => finishConfirm(false)}
            footer={(
              <>
                <button className="btn" type="button" onClick={() => finishConfirm(false)}>
                  {confirmState.cancelText || 'Batal'}
                </button>
                <button
                  className={`btn ${confirmState.danger ? 'btn-danger' : 'btn-primary'}`}
                  type="button"
                  onClick={() => finishConfirm(true)}
                >
                  {confirmState.confirmText || 'Ya, lanjutkan'}
                </button>
              </>
            )}
          >
            <div className="modal-amount" style={{ paddingTop: 2 }}>
              <div
                className="alert-icon"
                style={{
                  margin: '0 auto 13px',
                  width: 44,
                  height: 44,
                  background: confirmState.danger ? 'var(--red-soft)' : 'var(--amber-soft)',
                  color: confirmState.danger ? 'var(--red)' : '#b45309',
                }}
              >
                <Icon name={confirmState.iconName || 'alert'} />
              </div>
              <div className="confirm-message">{confirmState.message}</div>
            </div>
          </Modal>
        ) : null}
      </ConfirmContext.Provider>
    </ToastContext.Provider>
  );
}
