import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';

export default function StatusBadge() {
  const [index, setIndex] = useState(0);
  const labels = ["SUPABASE DB LIVE", "SECURE EMAIL"];

  useEffect(() => {
    const interval = setInterval(() => {
      setIndex((prev) => (prev + 1) % labels.length);
    }, 4000);
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="hidden md:flex items-center gap-2 bg-[#1a1a1a] border border-neutral-800 p-2 rounded-xl text-xs shadow-sm w-[170px] justify-start overflow-hidden relative h-8">
      <span className="relative flex h-2 w-2 shrink-0 z-10 ms-1">
        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
        <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
      </span>
      <AnimatePresence mode="wait">
        <motion.span
          key={index}
          initial={{ opacity: 0, y: 15, filter: 'blur(4px)' }}
          animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
          exit={{ opacity: 0, y: -15, filter: 'blur(4px)' }}
          transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
          className="font-mono font-bold text-neutral-400 whitespace-nowrap absolute left-7"
        >
          {labels[index]}
        </motion.span>
      </AnimatePresence>
    </div>
  );
}
