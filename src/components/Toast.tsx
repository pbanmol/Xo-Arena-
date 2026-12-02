import React from 'react';
import { AlertCircle, CheckCircle2, Info } from 'lucide-react';

export interface ToastItem {
  id: string;
  message: string;
  type?: 'info' | 'success' | 'error';
}

interface ToastProps {
  toasts: ToastItem[];
  onDismiss: (id: string) => void;
}

export const ToastContainer: React.FC<ToastProps> = ({ toasts, onDismiss }) => {
  return (
    <div
      className="fixed left-1/2 -translate-x-1/2 z-50 flex flex-col gap-2 w-11/12 max-w-sm pointer-events-none"
      style={{ top: 'max(0.9rem, env(safe-area-inset-top))' }}
    >
      {toasts.map((t) => (
        <div
          key={t.id}
          onClick={() => onDismiss(t.id)}
          className={`pointer-events-auto cursor-pointer px-4 py-3 rounded-2xl shadow-xl border-2 backdrop-blur-md flex items-center gap-2.5 text-xs font-bold transition-all animate-in fade-in slide-in-from-top-2 ${
            t.type === 'error'
              ? 'bg-rose-600 border-rose-400 text-white'
              : t.type === 'success'
              ? 'bg-emerald-600 border-emerald-400 text-white'
              : 'bg-slate-900/95 border-slate-700 text-white'
          }`}
        >
          <span className="flex-shrink-0">
            {t.type === 'error' ? (
              <AlertCircle size={18} strokeWidth={2.5} />
            ) : t.type === 'success' ? (
              <CheckCircle2 size={18} strokeWidth={2.5} />
            ) : (
              <Info size={18} strokeWidth={2.5} />
            )}
          </span>
          <span className="flex-1 leading-snug">{t.message}</span>
        </div>
      ))}
    </div>
  );
};
