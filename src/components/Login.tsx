import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Send, Mail, ShieldCheck, ArrowRight, Loader2, KeyRound } from 'lucide-react';

interface LoginProps {
  onLogin: () => void;
}

export default function Login({ onLogin }: LoginProps) {
  const [email, setEmail] = useState('');
  const [token, setToken] = useState('');
  const [step, setStep] = useState<'email' | 'token'>('email');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [captcha, setCaptcha] = useState({ a: Math.floor(Math.random() * 9) + 1, b: Math.floor(Math.random() * 9) + 1 });
  const [captchaAnswer, setCaptchaAnswer] = useState('');
  const [isCaptchaSolved, setIsCaptchaSolved] = useState(false);

  const handleRequestToken = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !isCaptchaSolved) return;
    
    setIsLoading(true);
    setError(null);

    try {
      const res = await fetch('/api/auth/request-token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      
      const data = await res.json();
      
      if (data.status === 'ok') {
        setStep('token');
      } else {
        setError(data.error || 'Failed to send token.');
        // Refresh captcha on failure
        setCaptcha({ a: Math.floor(Math.random() * 9) + 1, b: Math.floor(Math.random() * 9) + 1 });
        setCaptchaAnswer('');
        setIsCaptchaSolved(false);
      }
    } catch (err) {
      setError('Connection error. Please try again.');
      setCaptcha({ a: Math.floor(Math.random() * 9) + 1, b: Math.floor(Math.random() * 9) + 1 });
      setCaptchaAnswer('');
      setIsCaptchaSolved(false);
    } finally {
      setIsLoading(false);
    }
  };

  const handleVerifyToken = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;

    setIsLoading(true);
    setError(null);

    try {
      const res = await fetch('/api/auth/verify-token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, token }),
      });
      
      const data = await res.json();
      
      if (data.status === 'ok') {
        localStorage.setItem('isAuthenticated', 'true');
        onLogin();
      } else {
        setError(data.error || 'Invalid token.');
      }
    } catch (err) {
      setError('Verification error. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0a0a0a] flex items-center justify-center p-4">
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-red-600/10 rounded-full blur-[120px]" />
        <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-red-900/5 rounded-full blur-[120px]" />
      </div>

      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-md bg-neutral-900/50 backdrop-blur-xl border border-neutral-800 rounded-2xl overflow-hidden shadow-2xl relative z-10"
      >
        <div className="p-8">
          <div className="flex flex-col items-center mb-8">
            <div className="w-16 h-16 rounded-2xl bg-red-600 flex items-center justify-center text-white shadow-xl shadow-red-600/20 mb-4 relative overflow-hidden">
               <motion.div
                animate={{
                  x: [0, 10, -10, 0],
                  y: [0, -10, 10, 0],
                  rotate: [0, 360],
                  opacity: [1, 0.8, 1],
                }}
                transition={{
                  duration: 2,
                  repeat: Infinity,
                  ease: "anticipate"
                }}
                className="flex items-center justify-center"
              >
                <Send className="w-8 h-8 text-white -rotate-12" />
              </motion.div>
              <motion.div
                className="absolute inset-0 bg-white"
                initial={{ opacity: 0 }}
                animate={{
                  opacity: [0, 0.3, 0],
                }}
                transition={{
                  duration: 3,
                  repeat: Infinity,
                  ease: "easeInOut"
                }}
                style={{ mixBlendMode: 'overlay' }}
              />
            </div>
            <div className="flex flex-col items-center">
              <h1 className="text-3xl font-black text-white tracking-tighter uppercase font-title leading-none">CampSec</h1>
              <span className="text-xs text-red-500 font-mono font-bold tracking-[0.3em] uppercase mt-1">Protocol</span>
            </div>
            <p className="text-neutral-500 text-[10px] uppercase tracking-widest mt-4 font-medium opacity-60">Authentication Required</p>
          </div>

          <AnimatePresence mode="wait">
            {step === 'email' ? (
              <motion.div
                key="email-step"
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 20 }}
                transition={{ duration: 0.3 }}
              >
                <form onSubmit={handleRequestToken} className="space-y-4">
                  <div>
                    <label className="block text-xs font-medium text-neutral-400 mb-1.5 uppercase tracking-wider">
                      Administrator Email
                    </label>
                    <div className="relative group">
                      <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-500 group-focus-within:text-red-500 transition-colors" />
                      <input 
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="ragow49@gmail.com"
                        className="w-full bg-neutral-950 border border-neutral-800 rounded-xl py-3 pl-10 pr-4 text-white focus:outline-none focus:ring-2 focus:ring-red-500/20 focus:border-red-500/50 transition-all placeholder:text-neutral-700"
                        required
                        disabled={isLoading}
                      />
                    </div>
                  </div>

                  <div className="bg-neutral-950 border border-neutral-800 rounded-xl p-4">
                    <div className="flex items-center justify-between gap-4">
                      <div className="text-xs text-neutral-400 uppercase tracking-widest font-mono">
                        Security Verification: <span className="text-white font-bold">{captcha.a} + {captcha.b} = ?</span>
                      </div>
                      <input 
                        type="text"
                        value={captchaAnswer}
                        onChange={(e) => {
                          const val = e.target.value;
                          setCaptchaAnswer(val);
                          setIsCaptchaSolved(parseInt(val) === (captcha.a + captcha.b));
                        }}
                        placeholder="Result"
                        className="w-20 bg-neutral-900 border border-neutral-700 rounded-lg py-1.5 px-3 text-center text-white focus:outline-none focus:border-red-500/50 transition-all"
                        required
                      />
                    </div>
                  </div>

                  {error && (
                    <motion.div 
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      className="text-red-500 text-xs bg-red-500/10 border border-red-500/20 rounded-lg p-3 flex items-center gap-2"
                    >
                      <ShieldCheck className="w-4 h-4 shrink-0" />
                      {error}
                    </motion.div>
                  )}

                  <button 
                    type="submit"
                    disabled={isLoading || !email || !isCaptchaSolved}
                    className="w-full bg-white hover:bg-neutral-200 text-black font-bold py-3 px-4 rounded-xl flex items-center justify-center gap-2 transition-all active:scale-[0.98] disabled:opacity-30 disabled:cursor-not-allowed group"
                  >
                    {isLoading ? (
                      <Loader2 className="w-5 h-5 animate-spin" />
                    ) : (
                      <>
                        Authenticate Access
                        <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                      </>
                    )}
                  </button>
                </form>
              </motion.div>
            ) : (
              <motion.div
                key="token-step"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                transition={{ duration: 0.3 }}
              >
                <form onSubmit={handleVerifyToken} className="space-y-4">
                  <div>
                    <label className="block text-xs font-medium text-neutral-400 mb-1.5 uppercase tracking-wider">
                      Security Token
                    </label>
                    <div className="relative group">
                      <KeyRound className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-500 group-focus-within:text-red-500 transition-colors" />
                      <input 
                        type="text"
                        maxLength={6}
                        value={token}
                        onChange={(e) => setToken(e.target.value.replace(/[^0-9]/g, ''))}
                        placeholder="••••••"
                        className="w-full bg-neutral-950 border border-neutral-800 rounded-xl py-3 pl-10 pr-4 text-white font-mono text-xl tracking-[12px] focus:outline-none focus:ring-2 focus:ring-red-500/20 focus:border-red-500/50 transition-all placeholder:text-neutral-700"
                        required
                        disabled={isLoading}
                      />
                    </div>
                    <p className="text-[10px] text-neutral-500 mt-2 text-center">
                      Token sent to <span className="text-neutral-300 font-medium">{email}</span>. Valid for 5 minutes.
                    </p>
                  </div>

                  {error && (
                    <motion.div 
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      className="text-red-500 text-xs bg-red-500/10 border border-red-500/20 rounded-lg p-3 flex items-center gap-2"
                    >
                      <ShieldCheck className="w-4 h-4 shrink-0" />
                      {error}
                    </motion.div>
                  )}

                  <div className="flex gap-3 pt-2">
                    <button 
                      type="button"
                      onClick={() => {
                        setStep('email');
                        setCaptcha({ a: Math.floor(Math.random() * 9) + 1, b: Math.floor(Math.random() * 9) + 1 });
                        setCaptchaAnswer('');
                        setIsCaptchaSolved(false);
                      }}
                      className="flex-1 bg-neutral-800 hover:bg-neutral-700 text-white font-medium py-3 px-4 rounded-xl transition-all active:scale-[0.98]"
                      disabled={isLoading}
                    >
                      Back
                    </button>
                    <button 
                      type="submit"
                      disabled={isLoading || token.length !== 6}
                      className="flex-[2] bg-red-600 hover:bg-red-500 text-white font-bold py-3 px-4 rounded-xl flex items-center justify-center gap-2 transition-all active:scale-[0.98] disabled:opacity-50 group"
                    >
                      {isLoading ? (
                        <Loader2 className="w-5 h-5 animate-spin" />
                      ) : (
                        <>
                          Finalize Entry
                          <ShieldCheck className="w-4 h-4" />
                        </>
                      )}
                    </button>
                  </div>
                </form>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <div className="bg-neutral-950/50 border-t border-neutral-800 p-4 font-mono text-[9px] text-neutral-600 flex justify-between uppercase">
          <span>Encrypted Session</span>
          <span>CAMPSEC_CORE v2.1</span>
        </div>
      </motion.div>
    </div>
  );
}
