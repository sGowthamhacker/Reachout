import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';

interface SleekLoaderProps {
  theme?: 'dark' | 'light';
}

export default function SleekLoader({ theme = 'dark' }: SleekLoaderProps) {
  const [statusText, setStatusText] = useState('Initializing secure workspace...');
  const [subText, setSubText] = useState('Preparing security protocols...');

  useEffect(() => {
    // Text sequence simulation for a highly realistic loading experience
    const t1 = setTimeout(() => {
      setStatusText('Establishing secure network handshake...');
      setSubText('Synchronizing workspace data streams...');
    }, 600);

    const t2 = setTimeout(() => {
      setStatusText('Synchronizing workspace data streams...');
      setSubText('Configuring secure SMTP credentials...');
    }, 1300);

    const t3 = setTimeout(() => {
      setStatusText('Readying secure outbound modules...');
      setSubText('Loading campaign dashboards...');
    }, 2100);

    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
    };
  }, []);

  return (
    <div 
      className={`min-h-screen flex flex-col items-center justify-center relative overflow-hidden select-none font-sans ${
        theme === 'light' ? 'bg-white' : 'bg-[#0a0a0a]'
      }`} 
      id="sleek-splash-loader"
    >
      {/* Background subtle radial glow */}
      <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
        <div className="w-[450px] h-[450px] rounded-full bg-red-600/5 blur-[120px]" />
      </div>

      <motion.div
        initial={{ scale: 0.95, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ duration: 0.3, ease: 'easeInOut' }}
        className="flex flex-col items-center gap-3 text-center z-10"
      >
        <div className="relative w-10 h-10">
          {/* Outer spinning ring */}
          <div className="absolute inset-0 rounded-full border-2 border-red-500/10 border-t-red-600 animate-spin" />
          {/* Inner slower spinning ring */}
          <motion.div 
            className="absolute inset-1.5 rounded-full border border-red-500/5 border-b-red-600"
            animate={{ rotate: -360 }}
            transition={{ repeat: Infinity, duration: 0.8, ease: 'linear' }}
          />
        </div>

        <div className="h-6 mt-2 overflow-hidden flex flex-col justify-center">
          <AnimatePresence mode="wait">
            <motion.p
              key={statusText}
              initial={{ y: 8, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: -8, opacity: 0 }}
              transition={{ duration: 0.2, ease: "easeInOut" }}
              className={`text-xs font-semibold font-mono tracking-wider uppercase ${
                theme === 'light' ? 'text-slate-600' : 'text-neutral-300'
              }`}
            >
              {statusText}
            </motion.p>
          </AnimatePresence>
        </div>

        <div className="h-4 overflow-hidden flex flex-col justify-center">
          <AnimatePresence mode="wait">
            <motion.p
              key={subText}
              initial={{ y: 6, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: -6, opacity: 0 }}
              transition={{ duration: 0.2, ease: "easeInOut" }}
              className={`text-[10px] font-medium font-sans ${
                theme === 'light' ? 'text-slate-400' : 'text-neutral-500'
              }`}
            >
              {subText}
            </motion.p>
          </AnimatePresence>
        </div>
      </motion.div>
    </div>
  );
}
