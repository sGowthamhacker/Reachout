import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Send, Shield, RefreshCw } from 'lucide-react';

interface SleekLoaderProps {
  theme?: 'dark' | 'light';
}

export default function SleekLoader({ theme = 'dark' }: SleekLoaderProps) {
  const [statusText, setStatusText] = useState('Initializing CampSec core...');
  const [progress, setProgress] = useState(10);

  useEffect(() => {
    // Progress bar simulation
    const progressInterval = setInterval(() => {
      setProgress((prev) => {
        if (prev < 30) return prev + Math.floor(Math.random() * 8) + 5;
        if (prev < 65) return prev + Math.floor(Math.random() * 5) + 2;
        if (prev < 92) return prev + Math.floor(Math.random() * 3) + 1;
        return prev;
      });
    }, 150);

    // Text sequence simulation
    const textTimeout1 = setTimeout(() => {
      setStatusText('Establishing secure network handshake...');
    }, 600);

    const textTimeout2 = setTimeout(() => {
      setStatusText('Synchronizing workspace data streams...');
    }, 1300);

    const textTimeout3 = setTimeout(() => {
      setStatusText('Readying secure outbound modules...');
    }, 2100);

    return () => {
      clearInterval(progressInterval);
      clearTimeout(textTimeout1);
      clearTimeout(textTimeout2);
      clearTimeout(textTimeout3);
    };
  }, []);

  return (
    <div className={`min-h-screen flex flex-col items-center justify-center relative overflow-hidden select-none font-sans ${
      theme === 'light' ? 'bg-slate-50' : 'bg-[#0a0a0a]'
    }`} id="sleek-splash-loader">
      {/* Background radial glow */}
      <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
        <div className="w-[450px] h-[450px] rounded-full bg-red-600/5 blur-[120px]" />
      </div>

      <div className="z-10 flex flex-col items-center max-w-sm w-full px-6 text-center">
        {/* Animated logo wrapper */}
        <div className="relative mb-8">
          {/* Logo background pulse */}
          <motion.div
            animate={{
              scale: [1, 1.15, 1],
              opacity: [0.15, 0.4, 0.15],
            }}
            transition={{
              duration: 2,
              repeat: Infinity,
              ease: "easeInOut",
            }}
            className="absolute -inset-4 rounded-xl bg-red-600/30 blur-md"
          />

          {/* Logo container */}
          <motion.div
            initial={{ scale: 0.8, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ duration: 0.5, ease: "easeOut" }}
            className="w-16 h-16 rounded-2xl bg-red-600 flex items-center justify-center text-white shadow-lg relative overflow-hidden"
          >
            {/* Spinning background overlay */}
            <motion.div
              className="absolute inset-0 bg-white"
              initial={{ opacity: 0 }}
              animate={{
                opacity: [0, 0.25, 0],
              }}
              transition={{
                duration: 2.5,
                repeat: Infinity,
                ease: "easeInOut"
              }}
              style={{ mixBlendMode: 'overlay' }}
            />
            {/* Logo airplane */}
            <motion.div
              animate={{
                y: [0, -3, 3, 0],
                x: [0, 3, -3, 0],
                rotate: [0, -2, 2, 0],
              }}
              transition={{
                duration: 3,
                repeat: Infinity,
                ease: "easeInOut",
              }}
            >
              <Send className="w-8 h-8 text-white -rotate-12 transform" />
            </motion.div>
          </motion.div>

          {/* Shield status indicator in the corner of logo */}
          <motion.div
            initial={{ scale: 0, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ delay: 0.3, type: "spring", stiffness: 200 }}
            className={`absolute -bottom-1 -right-1 w-6 h-6 rounded-lg ${
              theme === 'light' ? 'bg-white border-slate-200' : 'bg-neutral-900 border-neutral-800'
            } border flex items-center justify-center shadow`}
          >
            <Shield className="w-3.5 h-3.5 text-red-500" />
          </motion.div>
        </div>

        {/* Brand details */}
        <motion.h1
          initial={{ y: 10, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ delay: 0.1 }}
          className={`text-xl font-black tracking-widest uppercase font-title leading-none ${
            theme === 'light' ? 'text-slate-900' : 'text-white'
          }`}
        >
          CampSec <span className="text-red-500 text-xs align-super font-semibold">WORKSPACE</span>
        </motion.h1>

        {/* Dynamic status text */}
        <div className="h-6 mt-3 mb-8 overflow-hidden">
          <AnimatePresence mode="wait">
            <motion.p
              key={statusText}
              initial={{ y: 12, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: -12, opacity: 0 }}
              transition={{ duration: 0.25, ease: "easeInOut" }}
              className={`text-xs font-mono tracking-tight ${
                theme === 'light' ? 'text-slate-500' : 'text-neutral-500'
              }`}
            >
              {statusText}
            </motion.p>
          </AnimatePresence>
        </div>

        {/* Premium Progress Bar */}
        <div className={`w-48 h-1 rounded-full relative overflow-hidden ${
          theme === 'light' ? 'bg-slate-200' : 'bg-neutral-800'
        }`}>
          {/* Active progress */}
          <motion.div
            className="h-full bg-red-600 rounded-full"
            style={{ width: `${Math.min(progress, 100)}%` }}
            transition={{ ease: "easeOut" }}
          />

          {/* Secondary glowing loading line */}
          <motion.div
            animate={{
              x: ['-100%', '200%']
            }}
            transition={{
              duration: 1.5,
              repeat: Infinity,
              ease: "linear"
            }}
            className="absolute top-0 bottom-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-white/30 to-transparent"
          />
        </div>

        {/* Small footer tag */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 0.4 }}
          transition={{ delay: 0.5 }}
          className="absolute bottom-8 flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-wider text-neutral-600"
        >
          <RefreshCw className="w-3 h-3 animate-spin" />
          Synchronized Environment
        </motion.div>
      </div>
    </div>
  );
}
