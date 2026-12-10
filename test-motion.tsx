import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { createRoot } from 'react-dom/client';

const App = () => {
  const [animState, setAnimState] = useState('idle');
  
  return (
    <div style={{ padding: 40 }}>
      <button onClick={() => setAnimState('idle')}>Idle</button>
      <button onClick={() => setAnimState('chain_swift')}>Grid</button>
      <button onClick={() => setAnimState('fusion')}>Fusion</button>
      
      <motion.div
        style={{ display: 'grid', justifyContent: 'center', alignContent: 'center', height: 240, width: 340, background: '#eee' }}
        animate={{
          gridTemplateColumns: animState === 'idle' ? "44px 44px 44px 44px 44px 44px" : (animState === 'chain_swift' ? "44px 44px 44px" : "80px"),
          gridTemplateRows: animState === 'idle' ? "56px" : (animState === 'chain_swift' ? "56px 56px" : "80px"),
          gap: animState === 'fusion' ? "0px" : "12px",
        }}
      >
        {[0, 1, 2, 3, 4, 5].map(i => {
           const isMerged = animState === 'fusion' && i === 0;
           return (
             <motion.div
               layout
               key={i}
               initial={false}
               animate={{
                 scale: animState === 'fusion' && i !== 0 ? 0 : 1,
                 opacity: animState === 'fusion' && i !== 0 ? 0 : 1,
               }}
               style={{
                 background: 'red',
                 position: animState === 'fusion' && i !== 0 ? 'absolute' : 'relative',
                 width: '100%',
                 height: '100%',
                 gridColumn: animState === 'fusion' && i !== 0 ? 1 : undefined,
                 gridRow: animState === 'fusion' && i !== 0 ? 1 : undefined,
               }}
             >
                {i}
             </motion.div>
           )
        })}
      </motion.div>
    </div>
  );
}

// createRoot(document.getElementById('root')).render(<App />);
