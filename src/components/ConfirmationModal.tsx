import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { AlertTriangle, X } from 'lucide-react';

interface ConfirmationModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  variant?: 'danger' | 'warning' | 'info';
}

export const ConfirmationModal: React.FC<ConfirmationModalProps> = ({
  isOpen,
  onClose,
  onConfirm,
  title,
  message,
  confirmText = 'Confirm',
  cancelText = 'Cancel',
  variant = 'danger'
}) => {
  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-overlay-scrim backdrop-blur-md popup-backdrop"
          />
          <motion.div
            initial={{ scale: 0.95, opacity: 0, y: 20 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.95, opacity: 0, y: 20 }}
            className="relative w-full max-w-md bg-neutral-900 border border-neutral-800 rounded-3xl p-6 shadow-2xl overflow-hidden"
          >
            {/* Visual accent for danger */}
            {variant === 'danger' && (
              <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-red-600 via-orange-500 to-red-600" />
            )}

            <div className="flex items-start gap-4 mb-6">
              <div className={`p-3 rounded-2xl ${
                variant === 'danger' ? 'bg-red-500/10 text-red-500' : 
                variant === 'warning' ? 'bg-orange-500/10 text-orange-500' : 
                'bg-blue-500/10 text-blue-500'
              }`}>
                <AlertTriangle className="w-6 h-6" />
              </div>
              <div className="flex-grow">
                <h3 className="text-lg font-bold text-white mb-2">{title}</h3>
                <p className="text-sm text-neutral-400 leading-relaxed">{message}</p>
              </div>
              <button 
                onClick={onClose}
                className="p-1 text-neutral-500 hover:text-white transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex gap-3">
              <button
                onClick={onClose}
                className="flex-grow py-3 px-4 rounded-xl border border-neutral-800 text-neutral-400 font-bold text-xs hover:bg-neutral-800 hover:text-white transition-all transition-colors"
              >
                {cancelText.toUpperCase()}
              </button>
              <button
                onClick={() => {
                  onConfirm();
                  onClose();
                }}
                className={`flex-grow py-3 px-4 rounded-xl font-black text-xs text-white transition-all active:scale-95 shadow-lg ${
                  variant === 'danger' ? 'bg-red-600 hover:bg-red-500 shadow-red-900/20' : 
                  variant === 'warning' ? 'bg-orange-600 hover:bg-orange-500 shadow-orange-900/20' : 
                  'bg-blue-600 hover:bg-blue-500 shadow-blue-900/20'
                }`}
              >
                {confirmText.toUpperCase()}
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
