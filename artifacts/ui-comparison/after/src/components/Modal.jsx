import { useEffect, useRef } from 'react';

/** Hộp thoại: dạng bottom sheet trên mobile, căn giữa trên màn hình lớn. */
export default function Modal({ title, onClose, children, size = 'md' }) {
  const dialogRef = useRef(null);
  const restoreFocusRef = useRef(document.activeElement);

  useEffect(() => {
    const dialog = dialogRef.current;
    const focusable = () => [...dialog.querySelectorAll('button, input, select, textarea, a[href], [tabindex]:not([tabindex="-1"])')].filter((element) => !element.disabled);
    const first = focusable()[0];
    first?.focus();
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
      if (e.key !== 'Tab') return;
      const elements = focusable();
      if (!elements.length) return;
      const firstElement = elements[0];
      const lastElement = elements[elements.length - 1];
      if (e.shiftKey && document.activeElement === firstElement) {
        e.preventDefault();
        lastElement.focus();
      } else if (!e.shiftKey && document.activeElement === lastElement) {
        e.preventDefault();
        firstElement.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
      restoreFocusRef.current?.focus?.();
    };
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center" role="dialog" aria-modal="true" aria-labelledby="modal-title">
      <div className="absolute inset-0 bg-slate-900/40" onClick={onClose} />
      <div ref={dialogRef} className={`relative w-full ${size === 'xl' ? 'sm:max-w-5xl' : 'sm:max-w-md'} bg-white rounded-t-xl sm:rounded-xl shadow-xl max-h-[92svh] overflow-y-auto pb-[env(safe-area-inset-bottom)]`}>
        <div className="sticky top-0 bg-white flex items-center justify-between px-4 sm:px-6 py-3 border-b border-slate-100">
          <h2 id="modal-title" className="text-base font-semibold text-slate-800">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 -mr-2 flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 text-xl"
            aria-label="Đóng"
          >
            ×
          </button>
        </div>
        <div className="px-4 sm:px-6 py-4">{children}</div>
      </div>
    </div>
  );
}
