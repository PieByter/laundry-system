'use client';

import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Icon from './Icon';

let modalStack = [];

export default function Modal({
  open,
  onClose,
  title,
  subtitle,
  children,
  footer,
  size = '',
  top = false,
  closeOnBackdrop = true,
}) {
  const [mounted, setMounted] = useState(false);
  const idRef = useRef({});
  const bodyRef = useRef(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!open) return undefined;
    const id = idRef.current;
    modalStack.push(id);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (event) => {
      if (event.key === 'Escape' && modalStack[modalStack.length - 1] === id) {
        onCloseRef.current?.();
      }
    };
    window.addEventListener('keydown', onKeyDown);

    const timer = setTimeout(() => {
      const focusable = bodyRef.current?.querySelector('input:not([type="hidden"]):not([disabled]), select:not([disabled]), textarea:not([disabled])');
      focusable?.focus();
    }, 40);

    return () => {
      clearTimeout(timer);
      modalStack = modalStack.filter((entry) => entry !== id);
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  if (!mounted || !open) return null;

  return createPortal(
    <div
      className={`modal-backdrop ${top ? 'modal-top' : ''}`.trim()}
      onMouseDown={(event) => {
        if (closeOnBackdrop && event.target === event.currentTarget) onClose?.();
      }}
    >
      <div className={`modal ${size}`.trim()} role="dialog" aria-modal="true" aria-label={title}>
        <div className="modal-head">
          <div className="modal-head-text">
            <h2>{title}</h2>
            {subtitle ? <p>{subtitle}</p> : null}
          </div>
          <button className="icon-btn modal-close" type="button" onClick={onClose} aria-label="Tutup">
            <Icon name="x" />
          </button>
        </div>
        <div className="modal-body" ref={bodyRef}>{children}</div>
        {footer ? <div className="modal-footer">{footer}</div> : null}
      </div>
    </div>,
    document.body
  );
}
