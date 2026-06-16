
import React, { useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { CheckCircle2, AlertCircle, X } from 'lucide-react';

export interface Toast {
  id: string;
  message: string;
  type: 'success' | 'error';
}

interface ToastsProps {
  toasts: Toast[];
  removeToast: (id: string) => void;
}

export default function Toasts({ toasts, removeToast }: ToastsProps) {
  return (
    <div className="fixed top-6 right-6 z-[9999] flex flex-col gap-3">
      <AnimatePresence mode="popLayout">
        {toasts.map((toast) => (
          <motion.div
            key={toast.id}
            layout
            initial={{ opacity: 0, y: -20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95, transition: { duration: 0.2 } }}
            className="flex items-center gap-3 px-4 py-3 bg-white rounded-2xl shadow-[0_8px_30px_rgb(0,0,0,0.12)] border border-neutral-100 min-w-[240px] max-w-sm pointer-events-auto"
          >
            <div className={`shrink-0 w-6 h-6 rounded-full flex items-center justify-center ${
              toast.type === 'success' ? 'bg-emerald-500 text-white' : 
              'bg-red-500 text-white'
            }`}>
              {toast.type === 'success' ? (
                <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="20 6 9 17 4 12" />
                </svg>
              ) : (
                <AlertCircle className="w-3.5 h-3.5" strokeWidth={3} />
              )}
            </div>
            
            <span className="flex-1 text-sm font-semibold text-neutral-900 tracking-tight leading-tight">
              {toast.message}
            </span>

            <button 
              onClick={() => removeToast(toast.id)}
              className="ml-2 p-1 text-neutral-400 hover:text-neutral-900 transition-colors"
              id={`close-global-toast-${toast.id}`}
            >
              <X className="w-4 h-4" strokeWidth={2.5} />
            </button>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
