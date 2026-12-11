import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Send, 
  Mail, 
  ShieldCheck, 
  ArrowRight, 
  Loader2, 
  KeyRound, 
  CheckCircle2, 
  AlertCircle, 
  Lock, 
  Check, 
  Sparkles,
  RefreshCw,
  Bell
} from 'lucide-react';

interface LoginProps {
  onLogin: (role: string, email: string) => void;
  theme?: 'dark' | 'light';
  toggleTheme?: () => void;
}

interface MiniToast {
  id: string;
  message: string;
  type: 'success' | 'error' | 'info';
}

export default function Login({ onLogin, theme = 'dark', toggleTheme }: LoginProps) {
  const [email, setEmail] = useState('');
  const [token, setToken] = useState('');
  const [step, setStep] = useState<'email' | 'token'>('email');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [rememberMe, setRememberMe] = useState(false);
  const [isAuthenticating, setIsAuthenticating] = useState(false);
  const [isSendingCode, setIsSendingCode] = useState(false);
  
  // Multiple Catpcha/Verification Strategy states
  const [captchaType, setCaptchaType] = useState<'slider' | 'checkbox' | 'math'>('slider');
  const [captcha, setCaptcha] = useState({ a: Math.floor(Math.random() * 9) + 1, b: Math.floor(Math.random() * 9) + 1 });
  const [captchaAnswer, setCaptchaAnswer] = useState('');
  const [sliderVal, setSliderVal] = useState(0);
  const [isSliderComplete, setIsSliderComplete] = useState(false);
  const [isCheckboxChecked, setIsCheckboxChecked] = useState(false);
  const [isCheckingBox, setIsCheckingBox] = useState(false);
  const [isCaptchaSolved, setIsCaptchaSolved] = useState(false);

  const [toasts, setToasts] = useState<MiniToast[]>([]);

  const removeToast = (id: string) => {
    setToasts(prev => prev.filter(t => t.id !== id));
  };

  const addToast = (message: string, type: 'success' | 'error' | 'info') => {
    const id = Math.random().toString(36).substring(7);
    setToasts(prev => [...prev, { id, message, type }]);
    setTimeout(() => {
      removeToast(id);
    }, 5000);
  };

  // Drag and drop states/refs for Swipe Lock
  const [isDragging, setIsDragging] = useState(false);
  const trackRef = useRef<HTMLDivElement>(null);
  const startXRef = useRef<number>(0);
  const isDraggingRef = useRef<boolean>(false);
  const isSliderCompleteRef = useRef<boolean>(false);

  useEffect(() => {
    isSliderCompleteRef.current = isSliderComplete;
  }, [isSliderComplete]);

  const handleDragStart = (e: React.MouseEvent<HTMLDivElement> | React.TouchEvent<HTMLDivElement>) => {
    if (isSliderComplete) return;
    isDraggingRef.current = true;
    setIsDragging(true);
    const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
    startXRef.current = clientX;

    document.addEventListener('mousemove', handleDragMove);
    document.addEventListener('mouseup', handleDragEnd);
    document.addEventListener('touchmove', handleDragMove, { passive: false });
    document.addEventListener('touchend', handleDragEnd);
  };

  const handleDragMove = (e: MouseEvent | TouchEvent) => {
    if (!isDraggingRef.current || !trackRef.current || isSliderCompleteRef.current) return;
    if ('touches' in e) {
      e.preventDefault();
    }
    const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
    const deltaX = clientX - startXRef.current;

    const trackWidth = trackRef.current.getBoundingClientRect().width;
    const knobWidth = 40; // width of the handle is 10 (w-10 = 40px)
    const maxDrag = trackWidth - knobWidth - 8; // Accounts for left-1 and right-1 padding (8px total)

    const dragPercentage = Math.max(0, Math.min(100, (deltaX / maxDrag) * 100));
    setSliderVal(dragPercentage);

    if (dragPercentage >= 95) {
      setSliderVal(100);
      setIsSliderComplete(true);
      setIsCaptchaSolved(true);
      setIsDragging(false);
      addToast("Swipe security verify successful.", "success");
      cleanupDragListeners();
    }
  };

  const handleDragEnd = () => {
    if (!isDraggingRef.current) return;
    isDraggingRef.current = false;
    setIsDragging(false);
    if (!isSliderCompleteRef.current) {
      setSliderVal(0);
    }
    cleanupDragListeners();
  };

  const cleanupDragListeners = () => {
    document.removeEventListener('mousemove', handleDragMove);
    document.removeEventListener('mouseup', handleDragEnd);
    document.removeEventListener('touchmove', handleDragMove);
    document.removeEventListener('touchend', handleDragEnd);
  };

  useEffect(() => {
    return () => {
      cleanupDragListeners();
    };
  }, []);

  // Sync solver statuses across tabs and state updates
  useEffect(() => {
    if (captchaType === 'slider') {
      setIsCaptchaSolved(isSliderComplete);
    } else if (captchaType === 'checkbox') {
      setIsCaptchaSolved(isCheckboxChecked);
    } else if (captchaType === 'math') {
      setIsCaptchaSolved(parseInt(captchaAnswer) === (captcha.a + captcha.b));
    }
  }, [captchaType, isSliderComplete, isCheckboxChecked, captchaAnswer, captcha]);

  const handleCheckboxClick = () => {
    if (isCheckboxChecked || isCheckingBox) return;
    setIsCheckingBox(true);
    setTimeout(() => {
      setIsCheckingBox(false);
      setIsCheckboxChecked(true);
      addToast("Outreach authentication check approved.", "success");
    }, 850);
  };

  const handleRefreshMath = () => {
    setCaptcha({ a: Math.floor(Math.random() * 9) + 1, b: Math.floor(Math.random() * 9) + 1 });
    setCaptchaAnswer('');
    setIsCaptchaSolved(false);
    addToast("Regenerated math check challenge.", "success");
  };

  const handleRequestToken = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !isCaptchaSolved) {
      addToast("Please complete your security check verification.", "info");
      return;
    }
    
    // Transition to token verification instantly
    setStep('token');
    setIsSendingCode(true);
    setError(null);

    try {
      const res = await fetch('/api/auth/request-token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      
      let data: any;
      try {
        data = await res.json();
      } catch (jsonErr) {
        if (res.status === 403) {
          throw new Error("Access restricted. This email is not on our authorized list.");
        } else {
          throw new Error("Failed to connect to authentication services.");
        }
      }
      
      if (res.ok && data.status === 'ok') {
        addToast("Security verification code sent to your email address.", "success");
      } else {
        const errorMsg = data?.error || 'Failed to send verification code.';
        setError(errorMsg);
        addToast(errorMsg, "error");
      }
    } catch (err: any) {
      const errMsg = err.message || 'Connection timeout. Please check SMTP settings.';
      setError(errMsg);
      addToast(errMsg, "error");
    } finally {
      setIsSendingCode(false);
    }
  };

  const resetVerifications = () => {
    setCaptcha({ a: Math.floor(Math.random() * 9) + 1, b: Math.floor(Math.random() * 9) + 1 });
    setCaptchaAnswer('');
    setSliderVal(0);
    setIsSliderComplete(false);
    setIsCheckboxChecked(false);
    setIsCaptchaSolved(false);
  };

  const handleVerifyToken = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || token.length !== 6) return;

    setIsLoading(true);
    setError(null);

    try {
      const res = await fetch('/api/auth/verify-token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, token, rememberMe }),
      });
      
      let data: any;
      try {
        data = await res.json();
      } catch (jsonErr) {
        if (res.status === 403) {
          throw new Error("Access restricted. This email is not on our authorized list.");
        } else {
          throw new Error("Verification check failed. Please check your network connection.");
        }
      }
      
      if (res.ok && data.status === 'ok') {
        addToast("Sign-in verification approved. Completing secure sequence...", "success");
        localStorage.setItem('isAuthenticated', 'true');
        setIsAuthenticating(true);
        // Let the OTPAnimationSequence call onLogin when it finishes
        (window as any).__LOGIN_ROLE = data.role || 'user';
        (window as any).__LOGIN_EMAIL = email;
      } else {
        const errorMsg = data?.error || 'Invalid verification code.';
        setError(errorMsg);
        addToast(errorMsg, "error");
      }
    } catch (err: any) {
      const errMsg = err.message || 'Authentication check failed. Please check your token.';
      setError(errMsg);
      addToast(errMsg, "error");
    } finally {
      setIsLoading(false);
    }
  };


  const BrandLogo = ({ size = "large" }: { size?: "large" | "small" }) => (
    <div className={`relative group ${size === "large" ? "mb-4" : "mb-6"}`}>
      <div className={`absolute -inset-1.5 bg-red-600/30 rounded-2xl blur-lg opacity-40 group-hover:opacity-70 transition duration-500`} />
      
      <div className={`relative ${size === "large" ? "w-14 h-14" : "w-10 h-10"} rounded-2xl bg-red-600 flex items-center justify-center text-white shadow-lg overflow-hidden`}>
        <motion.div
          animate={{
            x: [0, 2, -2, 0],
            y: [0, -2, 2, 0],
            rotate: [-12, -8, -16, -12],
          }}
          transition={{
            duration: 4,
            repeat: Infinity,
            ease: "easeInOut"
          }}
          className="flex items-center justify-center"
        >
          <Send className={`${size === "large" ? "w-7 h-7" : "w-5 h-5"}`} strokeWidth={2.5} />
        </motion.div>
        <span className="absolute inset-x-0 top-0 h-[30%] bg-gradient-to-b from-white/15 to-transparent pointer-events-none" />
      </div>
    </div>
  );

  const isReady = email.trim() !== '' && isCaptchaSolved;

  return (
    <div className={`min-h-screen flex items-center justify-center p-4 relative overflow-hidden select-none transition-colors duration-300 ${
      theme === 'light' ? 'bg-[#f8fafc]' : 'bg-[#07070a]'
    }`}>
      {/* Floating Theme Switcher */}
      {toggleTheme && (
        <button
          onClick={toggleTheme}
          type="button"
          className={`absolute top-6 right-6 p-2.5 rounded-xl border transition-all active:scale-95 cursor-pointer flex items-center justify-center shadow-sm z-50 ${
            theme === 'light'
              ? 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
              : 'bg-neutral-900 border-neutral-800 text-neutral-300 hover:bg-neutral-800 hover:text-white'
          }`}
          title={theme === 'light' ? 'Switch to Dark Mode' : 'Switch to Light Mode'}
        >
          {theme === 'light' ? (
            <svg className="w-4.5 h-4.5" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M21.752 15.002A9.718 9.718 0 0118 15.75c-5.385 0-9.75-4.365-9.75-9.75 0-1.33.266-2.597.748-3.752A9.753 9.753 0 003 11.25C3 16.635 7.365 21 12.75 21a9.753 9.753 0 009.002-5.998z" />
            </svg>
          ) : (
            <svg className="w-4.5 h-4.5" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364-6.364l-.707.707M6.343 17.657l-.707.707m0-12.728l.707.707m12.728 12.728l.707.707M12 8a4 4 0 100 8 4 4 0 000-8z" />
            </svg>
          )}
        </button>
      )}

      {/* Background visual graphics */}
      <div className={`absolute inset-0 pointer-events-none transition-colors duration-300 ${
        theme === 'light' 
          ? 'bg-[linear-gradient(to_right,#0f172a04_1px,transparent_1px),linear-gradient(to_bottom,#0f172a04_1px,transparent_1px)] bg-[size:32px_32px]'
          : 'bg-[linear-gradient(to_right,#1f1f2e0a_1px,transparent_1px),linear-gradient(to_bottom,#1f1f2e0a_1px,transparent_1px)] bg-[size:32px_32px]'
      }`} />
      <div className={`absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[550px] h-[550px] rounded-full blur-[140px] pointer-events-none animate-pulse ${
        theme === 'light' ? 'bg-red-500/3' : 'bg-red-600/5'
      }`} style={{ animationDuration: '8s' }} />

      {/* Modern web notifications panel */}
      <div className="fixed top-6 right-6 z-[100] flex flex-col gap-3">
        <AnimatePresence>
          {toasts.map(toast => (
            <motion.div
              key={toast.id}
              layout
              initial={{ opacity: 0, y: -20, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95, transition: { duration: 0.2 } }}
              className={`flex items-center gap-3 px-4 py-3.5 border shadow-[0_12px_40px_rgba(0,0,0,0.15)] rounded-2xl min-w-[280px] max-w-sm pointer-events-auto ${
                theme === 'light'
                  ? 'bg-white border-slate-200 text-slate-800 shadow-slate-100'
                  : 'bg-neutral-900 border-neutral-800 text-neutral-200 shadow-black'
              }`}
            >
              <div className={`shrink-0 w-8 h-8 rounded-full flex items-center justify-center ${
                toast.type === 'success' ? 'bg-emerald-500 text-white border border-emerald-400' :
                toast.type === 'error' ? 'bg-red-500/15 text-red-400' : 'bg-blue-500/15 text-blue-400'
              }`}>
                {toast.type === 'success' ? (
                  <Check className="w-5 h-5" strokeWidth={3} />
                ) : toast.type === 'error' ? (
                  <AlertCircle className="w-5 h-5" strokeWidth={3} />
                ) : (
                  <Sparkles className="w-5 h-5 animate-pulse" />
                )}
              </div>
              
              <span className={`flex-1 text-xs font-semibold tracking-tight leading-normal ${
                theme === 'light' ? 'text-slate-800' : 'text-neutral-200'
              }`}>
                {toast.message}
              </span>

              <button 
                onClick={() => removeToast(toast.id)}
                className={`transition-colors ${
                  theme === 'light' ? 'text-slate-400 hover:text-slate-900' : 'text-neutral-500 hover:text-white'
                }`}
                id={`close-toast-${toast.id}`}
              >
                <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M18 6L6 18M6 6l12 12" />
                </svg>
              </button>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      {/* Main glass security identity card */}
      <motion.div 
        initial={{ opacity: 0, scale: 0.98, y: 15 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
        className={`w-full max-w-[440px] backdrop-blur-3xl border rounded-3xl overflow-hidden relative z-10 transition-all duration-300 ${
          theme === 'light'
            ? 'bg-white/80 border-slate-200/80 shadow-[0_32px_64px_-16px_rgba(15,23,42,0.08)]'
            : 'bg-black/40 border-neutral-800/60 shadow-[0_32px_64px_-16px_rgba(0,0,0,0.85)]'
        }`}
      >
        {/* Superior crimson laser top line highlight */}
        <div className="absolute top-0 inset-x-0 h-[3px] bg-gradient-to-r from-transparent via-red-600/90 to-transparent" />
        
        {/* Subtle interior abstract glow */}
        <div className="absolute top-0 left-0 w-32 h-32 bg-red-500/5 rounded-full blur-2xl pointer-events-none" />

        <div className="p-8">
          <AnimatePresence mode="wait">
            {step === 'email' ? (
              <motion.div
                key="email-step"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.25 }}
                className="space-y-6"
              >
                <div className="flex flex-col items-center mb-6">
                  <BrandLogo size="large" />
                  
                  <div className="flex flex-col items-center text-center mt-2">
                    <h1 className={`text-2xl font-extrabold tracking-tight flex items-center gap-2 transition-colors duration-200 ${
                      theme === 'light' ? 'text-slate-950 font-sans' : 'text-white font-sans'
                    }`}>
                      CampSec <span className="text-[9px] tracking-[0.2em] font-mono text-red-500 bg-red-500/10 px-2 py-0.5 rounded-md border border-red-500/20 uppercase font-black">Portal</span>
                    </h1>
                    <p className={`text-[11px] mt-2 tracking-wide font-medium max-w-[280px] leading-relaxed transition-colors duration-200 ${
                      theme === 'light' ? 'text-slate-500' : 'text-neutral-400'
                    }`}>Verify your secure credentials to initiate your command session</p>
                  </div>
                </div>

                <form onSubmit={handleRequestToken} className="space-y-5">
                  <AnimatePresence initial={false}>
                    {!isReady && (
                      <motion.div
                        key="credentials-inputs"
                        initial={{ opacity: 1, height: 'auto' }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0, overflow: 'hidden' }}
                        transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
                        className="space-y-5"
                      >
                        <div>
                          <label className={`block text-[9px] font-black mb-2 uppercase tracking-[0.18em] transition-colors ${
                            theme === 'light' ? 'text-slate-400' : 'text-neutral-500'
                          }`}>
                            Security Identifier
                          </label>
                          <div className="relative group">
                            <div className="absolute left-4 top-1/2 -translate-y-1/2 text-neutral-500 group-focus-within:text-red-500 transition-colors">
                              <Mail className="w-4 h-4" strokeWidth={2} />
                            </div>
                            <input 
                              type="email"
                              value={email}
                              onChange={(e) => setEmail(e.target.value)}
                              placeholder="operator@campsec.net"
                              className={`w-full border rounded-xl py-3.5 pl-12 pr-4 text-sm transition-all focus:outline-none focus:ring-4 focus:ring-red-500/5 ${
                                theme === 'light'
                                  ? 'bg-white hover:bg-slate-50/50 border-slate-200 focus:bg-white text-slate-900 placeholder:text-slate-400 hover:border-slate-300 focus:border-red-500/60'
                                  : 'bg-black/40 hover:bg-black/60 border-neutral-800/70 focus:bg-black text-neutral-100 placeholder:text-neutral-600 hover:border-neutral-700 focus:border-red-500/60'
                              }`}
                              required
                              disabled={isLoading}
                            />
                          </div>
                        </div>

                        {/* Multi-Strategy Captcha Verification selector */}
                        <div className="space-y-3">
                          <div className="flex items-center justify-between">
                            <label className={`block text-[9px] font-black uppercase tracking-[0.18em] transition-colors ${
                              theme === 'light' ? 'text-slate-400' : 'text-neutral-500'
                            }`}>
                              Integrity Protocol
                            </label>
                            <span className={`text-[8px] font-bold tracking-wider uppercase ${
                              theme === 'light' ? 'text-slate-400' : 'text-neutral-500'
                            }`}>Style Select</span>
                          </div>

                          {/* Method Tabs */}
                          <div className={`flex border rounded-xl p-1 gap-1 transition-colors ${
                            theme === 'light'
                              ? 'border-slate-200 bg-slate-100/80'
                              : 'border-neutral-800/80 bg-black/60'
                          }`}>
                            {[
                              { id: 'slider', label: 'Swipe' },
                              { id: 'checkbox', label: 'One-Tap' },
                              { id: 'math', label: 'Math' }
                            ].map((tab) => (
                              <button
                                key={tab.id}
                                type="button"
                                onClick={() => {
                                  setCaptchaType(tab.id as 'slider' | 'checkbox' | 'math');
                                  if (tab.id === 'slider' && isSliderComplete) setIsCaptchaSolved(true);
                                  else if (tab.id === 'checkbox' && isCheckboxChecked) setIsCaptchaSolved(true);
                                  else if (tab.id === 'math' && captchaAnswer) {
                                    setIsCaptchaSolved(parseInt(captchaAnswer) === (captcha.a + captcha.b));
                                  } else {
                                    setIsCaptchaSolved(false);
                                  }
                                }}
                                className={`flex-1 text-[10px] py-1.5 rounded-lg font-bold tracking-wider uppercase transition-all cursor-pointer ${
                                  captchaType === tab.id 
                                    ? theme === 'light'
                                      ? 'bg-white text-slate-900 shadow-[0_2px_8px_rgba(0,0,0,0.06)]'
                                      : 'bg-neutral-900 text-white shadow-[0_2px_8px_rgba(0,0,0,0.5)] border border-neutral-800/60' 
                                    : theme === 'light'
                                      ? 'text-slate-400 hover:text-slate-700'
                                      : 'text-neutral-500 hover:text-neutral-300'
                                }`}
                              >
                                {tab.label}
                              </button>
                            ))}
                          </div>

                          {/* Dynamic Captcha Interface Display */}
                          <div className={`rounded-xl p-4 min-h-[76px] flex flex-col justify-center border transition-all ${
                            theme === 'light'
                              ? 'bg-slate-50 border-slate-200'
                              : 'bg-black/20 border-neutral-800/80'
                          }`}>
                            <AnimatePresence mode="wait">
                              {captchaType === 'slider' && (
                                <motion.div
                                  key="captcha-slider"
                                  initial={{ opacity: 0, y: 5 }}
                                  animate={{ opacity: 1, y: 0 }}
                                  exit={{ opacity: 0, y: -5 }}
                                  transition={{ duration: 0.15 }}
                                  className="space-y-2"
                                >
                                  <div 
                                    ref={trackRef}
                                    className={`relative w-full h-12 border rounded-xl flex items-center justify-center overflow-hidden ${
                                      theme === 'light'
                                        ? 'bg-slate-100/50 border-slate-200'
                                        : 'bg-black/50 border-neutral-800/70'
                                    }`}
                                  >
                                    {/* Track Indicator Text */}
                                    <div className={`absolute inset-x-0 mx-auto flex items-center justify-center pointer-events-none select-none text-[10px] font-bold tracking-[0.12em] uppercase ${
                                      theme === 'light' ? 'text-slate-500' : 'text-neutral-400'
                                    }`}>
                                      {isSliderComplete ? (
                                        <span className="text-emerald-500 font-bold flex items-center gap-1.5">
                                          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" /> SECURITY UNLOCKED
                                        </span>
                                      ) : (
                                        "Slide to authorized authorization"
                                      )}
                                    </div>
                                    
                                    {/* Slider track highlighter */}
                                    <div 
                                      className={`absolute left-0 top-0 bottom-0 pointer-events-none ${
                                        isDragging ? 'transition-none' : 'transition-all duration-200'
                                      } bg-red-600/10`}
                                      style={{ width: `${sliderVal}%` }}
                                    />

                                    {/* Sliding visual Knob */}
                                    <div 
                                      onMouseDown={handleDragStart}
                                      onTouchStart={handleDragStart}
                                      className={`absolute left-1 top-1 bottom-1 w-10 rounded-lg bg-red-600 flex items-center justify-center text-white shadow-md select-none z-10 transition-all ${
                                        isDragging ? 'transition-none duration-0' : 'duration-200'
                                      } ${
                                        isSliderComplete 
                                          ? 'cursor-default' 
                                          : 'cursor-grab active:cursor-grabbing hover:brightness-110 active:scale-95'
                                      }`}
                                      style={{ left: `calc(${sliderVal}% - ${sliderVal / 100 * 40}px)` }}
                                    >
                                      {isSliderComplete ? (
                                        <Check className="w-4 h-4 text-white" strokeWidth={3} />
                                      ) : (
                                        <ArrowRight className="w-4 h-4 text-white animate-pulse" />
                                      )}
                                    </div>
                                  </div>
                                </motion.div>
                              )}

                              {captchaType === 'checkbox' && (
                                <motion.div
                                  key="captcha-checkbox"
                                  initial={{ opacity: 0, y: 5 }}
                                  animate={{ opacity: 1, y: 0 }}
                                  exit={{ opacity: 0, y: -5 }}
                                  transition={{ duration: 0.15 }}
                                >
                                  <div 
                                    onClick={handleCheckboxClick}
                                    className={`w-full border rounded-xl p-3 flex items-center justify-between cursor-pointer transition-all duration-200 ${
                                      theme === 'light'
                                        ? 'bg-slate-100/30 hover:bg-slate-100/70 border-slate-200'
                                        : 'bg-black/30 hover:bg-black/50 border border-neutral-800/80'
                                    }`}
                                  >
                                    <div className="flex items-center gap-3">
                                      <div className={`w-6 h-6 rounded-lg border flex items-center justify-center transition-all duration-300 shrink-0 ${
                                        isCheckboxChecked 
                                          ? 'bg-emerald-500 border-emerald-400 text-neutral-950 shadow-lg shadow-emerald-500/10' 
                                          : theme === 'light'
                                            ? 'bg-white border-slate-300 hover:border-slate-400'
                                            : 'bg-black border-neutral-700 hover:border-neutral-500'
                                      }`}>
                                        {isCheckingBox ? (
                                          <Loader2 className="w-3.5 h-3.5 animate-spin text-red-500" />
                                        ) : isCheckboxChecked ? (
                                          <Check className="w-4 h-4" strokeWidth={3} />
                                        ) : null}
                                      </div>
                                      <span className={`text-xs font-bold select-none text-left ${
                                        theme === 'light' ? 'text-slate-700' : 'text-neutral-300'
                                      }`}>
                                        I verify I am an authorized operator
                                      </span>
                                    </div>
                                    <div className="flex flex-col items-end opacity-60 ml-2">
                                      <ShieldCheck className="w-4 h-4 text-red-500" />
                                      <span className={`text-[8px] font-mono tracking-wider mt-0.5 ${
                                        theme === 'light' ? 'text-slate-400' : 'text-neutral-400'
                                      }`}>CampSec</span>
                                    </div>
                                  </div>
                                </motion.div>
                              )}

                              {captchaType === 'math' && (
                                <motion.div
                                  key="captcha-math"
                                  initial={{ opacity: 0, y: 5 }}
                                  animate={{ opacity: 1, y: 0 }}
                                  exit={{ opacity: 0, y: -5 }}
                                  transition={{ duration: 0.15 }}
                                  className="flex items-center justify-between gap-4 w-full"
                                >
                                  <div className="flex-1">
                                    <div className={`text-[8px] uppercase tracking-[0.15em] font-mono font-bold ${
                                      theme === 'light' ? 'text-slate-400' : 'text-neutral-500'
                                    }`}>Verification Sum</div>
                                    <div className={`text-xs mt-1 font-bold ${
                                      theme === 'light' ? 'text-slate-800' : 'text-white'
                                    }`}>
                                      Please solve: <span className="text-red-500 font-extrabold">{captcha.a} + {captcha.b} =</span>
                                    </div>
                                  </div>
                                  
                                  <div className="flex items-center gap-2">
                                    <button
                                      type="button"
                                      onClick={handleRefreshMath}
                                      title="Regenerate Security Sum"
                                      className={`p-2 rounded-lg border transition-all cursor-pointer active:scale-90 ${
                                        theme === 'light'
                                          ? 'bg-white border-slate-200 text-slate-500 hover:text-slate-800 hover:bg-slate-50'
                                          : 'bg-black border-neutral-800 hover:border-neutral-700 text-neutral-500 hover:text-white'
                                      }`}
                                    >
                                      <RefreshCw className="w-3.5 h-3.5" />
                                    </button>
                                    
                                    <div className="relative">
                                      <input 
                                        type="number"
                                        pattern="[0-9]*"
                                        value={captchaAnswer}
                                        onChange={(e) => {
                                          const val = e.target.value;
                                          setCaptchaAnswer(val);
                                          setIsCaptchaSolved(parseInt(val) === (captcha.a + captcha.b));
                                        }}
                                        placeholder="Sum"
                                        className={`w-20 border rounded-lg py-2 px-2.5 text-center text-xs font-mono font-bold focus:outline-none focus:border-red-500/50 transition-all ${
                                          theme === 'light'
                                            ? 'bg-white border-slate-300 text-slate-900 placeholder:text-slate-400'
                                            : 'bg-black border-neutral-800 text-white placeholder:text-neutral-700'
                                        }`}
                                        required
                                        disabled={isLoading}
                                      />
                                      {isCaptchaSolved && (
                                        <div className="absolute -top-1.5 -right-1.5 bg-emerald-500 text-neutral-950 w-4.5 h-4.5 rounded-full flex items-center justify-center shadow-lg shadow-emerald-500/20">
                                          <Check className="w-3 h-3" strokeWidth={3.5} />
                                        </div>
                                      )}
                                    </div>
                                  </div>
                                </motion.div>
                              )}
                            </AnimatePresence>
                          </div>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>

                  <AnimatePresence>
                    {isReady && (
                      <motion.div
                        key="ready-state-indicator"
                        initial={{ opacity: 0, scale: 0.95, y: -10 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.95, y: -10 }}
                        transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
                        className={`border rounded-xl p-5 flex flex-col gap-3 relative overflow-hidden transition-all duration-300 ${
                          theme === 'light'
                            ? 'bg-emerald-50/50 border-emerald-200/80 shadow-[0_8px_20px_rgba(16,185,129,0.04)]'
                            : 'bg-emerald-950/10 border-emerald-500/20 shadow-[0_8px_20px_rgba(16,185,129,0.02)]'
                        }`}
                      >
                        {/* Background subtle light glow */}
                        <div className="absolute -right-8 -top-8 w-20 h-20 bg-emerald-500/10 rounded-full blur-xl pointer-events-none" />
                        
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-500 flex items-center justify-center shrink-0 border border-emerald-500/20">
                            <ShieldCheck className="w-5 h-5 animate-pulse" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className={`text-[9px] font-extrabold uppercase tracking-[0.18em] ${
                              theme === 'light' ? 'text-emerald-700' : 'text-emerald-400'
                            }`}>
                              AUTHORIZED IDENTITY
                            </p>
                            <p className={`text-xs font-bold truncate mt-0.5 ${
                              theme === 'light' ? 'text-slate-800' : 'text-neutral-200'
                            }`}>
                              {email}
                            </p>
                          </div>
                          
                          <button
                            type="button"
                            onClick={resetVerifications}
                            className={`text-[9px] font-bold uppercase tracking-wider px-3 py-1.5 rounded-lg border transition-all hover:scale-95 active:scale-90 cursor-pointer ${
                              theme === 'light'
                                ? 'border-slate-200 hover:bg-slate-100/80 text-slate-600 bg-white'
                                : 'border-neutral-800 hover:bg-neutral-900 text-neutral-400 hover:text-white bg-neutral-950/80'
                            }`}
                          >
                            Reset
                          </button>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>

                  {error && (
                    <motion.div 
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      className={`text-xs border rounded-xl p-3 flex items-start gap-2.5 ${
                        theme === 'light'
                          ? 'text-red-800 bg-red-50 border-red-200'
                          : 'text-red-400 bg-red-950/20 border-red-900/30'
                      }`}
                    >
                      <AlertCircle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
                      <span className="flex-1">{error}</span>
                    </motion.div>
                  )}

                  <AnimatePresence>
                    {isReady && (
                      <motion.div
                        key="submit-button-wrap"
                        initial={{ opacity: 0, y: 15, scale: 0.97 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: 10, scale: 0.97 }}
                        transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
                        className="relative group mt-2"
                      >
                        {/* Bottom crimson radial fade glow to make it "feel good" */}
                        <div className="absolute -bottom-4 left-1/2 -translate-x-1/2 w-4/5 h-8 bg-red-600/25 blur-xl rounded-full opacity-80 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none" />
                        
                        <button 
                          type="submit"
                          id="submit-verification-btn"
                          disabled={isLoading}
                          className={`w-full text-xs font-black uppercase tracking-wider py-4 px-4 rounded-xl flex items-center justify-center gap-2 transition-all cursor-pointer active:scale-[0.98] shadow-lg relative overflow-hidden ${
                            theme === 'light'
                              ? 'bg-gradient-to-r from-red-600 to-red-500 text-white hover:from-red-700 hover:to-red-600 shadow-red-500/10'
                              : 'bg-gradient-to-r from-red-600 to-red-500 text-white hover:from-red-500 hover:to-red-400 shadow-red-600/20'
                          }`}
                        >
                          {/* Beautiful animated light stripe scanning across the button */}
                          <motion.div
                            className="absolute inset-y-0 w-20 bg-gradient-to-r from-transparent via-white/20 to-transparent -skew-x-12 pointer-events-none"
                            animate={{
                              left: ['-100%', '200%']
                            }}
                            transition={{
                              repeat: Infinity,
                              duration: 2,
                              ease: "linear",
                              repeatDelay: 1
                            }}
                          />
                          
                          {isLoading ? (
                            <Loader2 className="w-4 h-4 animate-spin text-white" />
                          ) : (
                            <>
                              Send Verification Code
                              <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-1 duration-200" />
                            </>
                          )}
                        </button>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </form>
              </motion.div>
            ) : (
              <motion.div
                key="token-step"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.2 }}
                className="space-y-4"
              >
                <div className="flex flex-col items-center mb-6">
                  <BrandLogo size="small" />
                </div>
                <form onSubmit={handleVerifyToken} className="space-y-4">
                  <div>
                    <label className={`block text-[10px] font-bold mb-1.5 uppercase tracking-widest transition-colors ${
                      theme === 'light' ? 'text-slate-500' : 'text-neutral-400'
                    }`}>
                      Enter Verification Code
                    </label>
                    <OTPAnimationSequence
                      token={token}
                      setToken={(nextToken) => {
                        setToken(nextToken);
                        if (error) setError(null);
                      }}
                      isLoading={isLoading}
                      theme={theme}
                      isAuthenticating={isAuthenticating}
                      hasError={Boolean(error)}
                      onComplete={() => {
                        const role = (window as any).__LOGIN_ROLE || 'user';
                        const em = (window as any).__LOGIN_EMAIL || email;
                        onLogin(role, em);
                      }}
                    />
                    {isSendingCode ? (
                      <p className="text-[10px] text-neutral-500 mt-2 text-center flex items-center justify-center gap-1.5">
                        <Loader2 className="w-3 h-3 animate-spin text-red-500" />
                        <span>Sending code to <span className={`font-semibold ${theme === 'light' ? 'text-slate-700' : 'text-neutral-300'}`}>{email}</span>...</span>
                      </p>
                    ) : (
                      <p className="text-[10px] text-neutral-500 mt-2 text-center">
                        A code has been sent to <span className={`font-semibold ${theme === 'light' ? 'text-slate-700' : 'text-neutral-300'}`}>{email}</span>. Please verify immediately.
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-2.5 px-1 py-1">
                    <button
                      type="button"
                      id="remember-me-toggle"
                      onClick={() => setRememberMe(!rememberMe)}
                      className={`flex items-center gap-2 transition-colors cursor-pointer text-left ${
                        theme === 'light' ? 'text-slate-500 hover:text-slate-800' : 'text-neutral-400 hover:text-white'
                      }`}
                    >
                      <div className={`w-4 h-4 rounded border flex items-center justify-center transition-all ${
                        rememberMe 
                          ? 'bg-red-600 border-red-500 text-white' 
                          : theme === 'light'
                            ? 'border-slate-300 bg-white'
                            : 'border-neutral-700 bg-neutral-950'
                      }`}>
                        {rememberMe && <Check className="w-3 h-3" strokeWidth={3} />}
                      </div>
                      <span className="text-xs select-none">Remember access for 30 days</span>
                    </button>
                  </div>

                  {error && (
                    <motion.div 
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      className={`text-xs border rounded-xl p-3 flex items-center gap-2 ${
                        theme === 'light'
                          ? 'text-red-850 bg-red-50 border-red-200'
                          : 'text-red-500 bg-red-950/20 border-red-900/30'
                      }`}
                    >
                      <AlertCircle className="w-4 h-4 shrink-0 text-red-500" />
                      <span>{error}</span>
                    </motion.div>
                  )}

                  <div className="flex gap-3 pt-2">
                    <button 
                      type="button"
                      onClick={() => {
                        setStep('email');
                        setToken('');
                        setError(null);
                        resetVerifications();
                      }}
                      className={`flex-1 text-xs font-bold uppercase tracking-wider py-3 px-4 rounded-xl transition-all cursor-pointer active:scale-[0.98] border ${
                        theme === 'light'
                          ? 'bg-white hover:bg-slate-50 border-slate-200 text-slate-700'
                          : 'bg-neutral-900 hover:bg-neutral-800 border-neutral-800 text-neutral-200'
                      }`}
                      disabled={isLoading || isAuthenticating}
                    >
                      Back
                    </button>
                    <button 
                      type="submit"
                      disabled={isLoading || isAuthenticating || token.length !== 6}
                      className="flex-[2] bg-red-600 hover:bg-red-500 text-white text-xs font-bold uppercase tracking-wider py-3 px-4 rounded-xl flex items-center justify-center gap-1.5 transition-all cursor-pointer active:scale-[0.98] disabled:opacity-30 disabled:cursor-not-allowed"
                    >
                      {isLoading ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : isAuthenticating ? (
                        <>
                          Verifying
                          <Loader2 className="w-4 h-4 animate-spin" />
                        </>
                      ) : (
                        <>
                          Sign In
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

        {/* Footer info bar using humble/natural text as requested */}
        <div className={`border-t px-8 py-4.5 font-sans text-[10px] flex justify-between uppercase tracking-wider leading-none transition-colors duration-300 ${
          theme === 'light'
            ? 'bg-slate-50/50 border-slate-100 text-slate-400'
            : 'bg-neutral-950 border-neutral-900 text-neutral-500'
        }`}>
          <span className="flex items-center gap-1.5"><Lock className="w-3.5 h-3.5 text-neutral-500" /> Protected Portal</span>
          <span className="flex items-center gap-1.5"><Bell className="w-3.5 h-3.5 text-yellow-500 bell-shake" /> <span className="shimmer-text font-bold">UPDATED VERSION RUNNING</span></span>
        </div>
      </motion.div>
    </div>
  );
}

type OTPAnimStage = 'idle' | 'wire' | 'grid2x3' | 'orbit' | 'converge' | 'done';

const OTP_BOX_POS_LINE = [-112, -67.2, -22.4, 22.4, 67.2, 112];
const OTP_BOX_POS_2X3: Array<{ x: number; y: number }> = [
  { x: -56, y: -35 },
  { x: 0, y: -35 },
  { x: 56, y: -35 },
  { x: 56, y: 35 },
  { x: 0, y: 35 },
  { x: -56, y: 35 },
];
const OTP_ORBIT_ANGLES_DEG = [-150, -90, -30, 30, 90, 150];
const OTP_ORBIT_RADIUS = 62;

const OTPAnimationSequence = ({
  token,
  setToken,
  isLoading,
  theme,
  isAuthenticating,
  hasError = false,
  onComplete
}: {
  token: string;
  setToken: (t: string) => void;
  isLoading: boolean;
  theme: 'light' | 'dark';
  isAuthenticating: boolean;
  hasError?: boolean;
  onComplete?: () => void;
}) => {
  const [animState, setAnimState] = useState<OTPAnimStage>('idle');
  const [isFocused, setIsFocused] = useState(true);
  const inputRef = useRef<HTMLInputElement>(null);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  useEffect(() => {
    if (!isAuthenticating) {
      setAnimState('idle');
      return;
    }

    setAnimState('wire');
    const t1 = setTimeout(() => setAnimState('grid2x3'), 1150);
    const t2 = setTimeout(() => setAnimState('orbit'), 1700);
    const t3 = setTimeout(() => setAnimState('converge'), 3150);
    const t4 = setTimeout(() => setAnimState('done'), 3600);
    const t5 = setTimeout(() => {
      onCompleteRef.current?.();
    }, 4900);

    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
      clearTimeout(t4);
      clearTimeout(t5);
    };
  }, [isAuthenticating]);

  const digits = token.padEnd(6, ' ').split('');
  const filledCount = token.length;
  const activeIndex = Math.min(filledCount, 5);
  const isLight = theme === 'light';

  const baseBorderColor = isLight ? '#cbd5e1' : '#262626';
  const filledIdleBorderColor = isLight ? '#10b981' : '#10b981';
  const activeIdleBorderColor = '#ef4444';
  const baseBg = isLight ? '#f8fafc' : '#09090d';
  const filledBg = isLight ? '#ecfdf5' : '#07140f';
  const baseTextColor = isLight ? '#0f172a' : '#ffffff';

  const isOrbiting = animState === 'orbit' || animState === 'converge';
  const showStageLabel = animState !== 'idle';

  const stageLabel =
    animState === 'wire'
      ? 'LINKING VERIFICATION NODES...'
      : animState === 'grid2x3'
        ? 'ALIGNING 3×3 SECURITY MATRIX...'
        : animState === 'orbit' || animState === 'converge'
          ? 'SYNCING CIRCULAR CIPHER...'
          : animState === 'done'
            ? 'ACCESS VERIFIED'
            : '';

  return (
    <div
      onClick={() => {
        if (!isLoading && !isAuthenticating) {
          inputRef.current?.focus();
        }
      }}
      className={`relative w-full h-[240px] flex items-center justify-center overflow-hidden rounded-2xl border transition-colors duration-300 ${
        isLight
          ? 'bg-slate-50/70 border-slate-200/80'
          : 'bg-neutral-950/70 border-neutral-800/80'
      }`}
    >
      {/* Subtle radial ambient glow */}
      <motion.div
        aria-hidden="true"
        animate={{
          opacity: animState === 'idle' ? 0.18 : animState === 'done' ? 0.6 : 0.4,
          scale: animState === 'done' ? 1.25 : 1,
        }}
        transition={{ duration: 0.6 }}
        className="absolute w-56 h-56 rounded-full pointer-events-none blur-3xl bg-emerald-500/20"
      />

      {/* Hidden input */}
      <input
        ref={inputRef}
        type="text"
        inputMode="numeric"
        autoComplete="one-time-code"
        maxLength={6}
        value={token}
        onFocus={() => setIsFocused(true)}
        onBlur={() => setIsFocused(false)}
        onChange={(e) => setToken(e.target.value.replace(/[^0-9]/g, ''))}
        disabled={isLoading || isAuthenticating}
        className="absolute inset-0 opacity-0 cursor-text w-full h-full z-30"
        autoFocus
      />

      {/* Fixed center stage (0,0 at exact center) */}
      <div className="relative w-[340px] h-[200px] pointer-events-none">
        {/* Idle progressive fill trace wire behind boxes */}
        <AnimatePresence>
          {animState === 'idle' && (
            <motion.div
              key="idle-trace"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[180px] h-[2px] z-0"
            >
              <div
                className={`w-full h-full rounded-full ${
                  isLight ? 'bg-slate-200' : 'bg-neutral-800'
                }`}
              />
              <motion.div
                className="absolute left-0 top-0 h-full rounded-full bg-gradient-to-r from-emerald-500 via-emerald-400 to-teal-400 shadow-[0_0_10px_rgba(16,185,129,0.65)]"
                animate={{
                  width:
                    filledCount <= 1
                      ? '0%'
                      : `${((Math.min(filledCount, 6) - 1) / 5) * 100}%`,
                }}
                transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
              />
            </motion.div>
          )}
        </AnimatePresence>

        {/* Stage 1: Passing luminous wire connection */}
        <AnimatePresence>
          {animState === 'wire' && (
            <motion.div
              key="wire-pass"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[220px] h-[24px] flex items-center z-0"
            >
              {/* Base rail */}
              <div
                className={`w-full h-[2px] rounded-full ${
                  isLight ? 'bg-emerald-200/70' : 'bg-emerald-950/90'
                }`}
              />
              {/* Active neon wire */}
              <motion.div
                initial={{ scaleX: 0 }}
                animate={{ scaleX: 1 }}
                transition={{ duration: 0.85, ease: [0.22, 1, 0.36, 1] }}
                className="absolute left-0 right-0 h-[3px] origin-left rounded-full bg-gradient-to-r from-emerald-500 via-[#00FF88] to-cyan-300 shadow-[0_0_16px_#00FF88]"
              />
              {/* Traveling plasma spark head */}
              <motion.div
                initial={{ x: 0, opacity: 0 }}
                animate={{ x: [0, 214], opacity: [0, 1, 1, 0] }}
                transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
                className="absolute left-0 w-3.5 h-3.5 -ml-1.5 rounded-full bg-white shadow-[0_0_18px_4px_#00FF88]"
              />
            </motion.div>
          )}
        </AnimatePresence>

        {/* Stage 2/3 Rotating Orbit Container (rotates clockwise 2 full turns = 720deg) */}
        <motion.div
          className="absolute inset-0"
          initial={false}
          animate={{
            rotate: isOrbiting ? 720 : 0,
            opacity: animState === 'done' ? 0 : 1,
          }}
          transition={{
            rotate: isOrbiting
              ? { duration: 1.85, ease: [0.42, 0, 0.18, 1] }
              : { duration: 0 },
            opacity: { duration: 0.2 },
          }}
        >
          {/* Glowing orbital circular track during 3x3 -> orbit */}
          <AnimatePresence>
            {(animState === 'grid2x3' || isOrbiting) && (
              <motion.svg
                key="orbit-track"
                viewBox="0 0 160 160"
                initial={{ opacity: 0, scale: 0.7 }}
                animate={{
                  opacity: animState === 'converge' ? 0 : 1,
                  scale: animState === 'converge' ? 0.35 : 1,
                }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[160px] h-[160px] z-0"
              >
                <defs>
                  <linearGradient id="otpOrbitGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#10b981" stopOpacity="0.95" />
                    <stop offset="50%" stopColor="#34d399" stopOpacity="0.3" />
                    <stop offset="100%" stopColor="#2dd4bf" stopOpacity="0.95" />
                  </linearGradient>
                </defs>
                <circle
                  cx="80"
                  cy="80"
                  r={OTP_ORBIT_RADIUS}
                  fill="none"
                  stroke="url(#otpOrbitGrad)"
                  strokeWidth="2"
                  strokeDasharray="10 6"
                />
                <circle
                  cx="80"
                  cy="80"
                  r={OTP_ORBIT_RADIUS - 14}
                  fill="none"
                  stroke="#10b981"
                  strokeOpacity="0.22"
                  strokeWidth="1"
                />
              </motion.svg>
            )}
          </AnimatePresence>

          {/* 6 OTP Boxes / Nodes */}
          {[0, 1, 2, 3, 4, 5].map((i) => {
            const char = digits[i];
            const isFilled = char !== ' ';
            const isActiveSlot = animState === 'idle' && isFocused && i === activeIndex && filledCount < 6;

            // Compute target transform from exact center (0,0)
            let targetX = OTP_BOX_POS_LINE[i];
            let targetY = 0;
            let targetWidth = 40;
            let targetHeight = 52;
            let targetRadius = 12;
            let targetScale = 1;
            let targetOpacity = 1;

            if (animState === 'grid2x3') {
              targetX = OTP_BOX_POS_2X3[i].x;
              targetY = OTP_BOX_POS_2X3[i].y;
              targetWidth = 42;
              targetHeight = 46;
              targetRadius = 14;
            } else if (animState === 'orbit') {
              const rad = (OTP_ORBIT_ANGLES_DEG[i] * Math.PI) / 180;
              targetX = Math.cos(rad) * OTP_ORBIT_RADIUS;
              targetY = Math.sin(rad) * OTP_ORBIT_RADIUS;
              targetWidth = 34;
              targetHeight = 34;
              targetRadius = 9999;
            } else if (animState === 'converge') {
              targetX = 0;
              targetY = 0;
              targetWidth = 26;
              targetHeight = 26;
              targetRadius = 9999;
              targetScale = 0.4;
              targetOpacity = 0;
            } else if (animState === 'done') {
              targetX = 0;
              targetY = 0;
              targetWidth = 26;
              targetHeight = 26;
              targetRadius = 9999;
              targetScale = 0;
              targetOpacity = 0;
            }

            const isWireLit = animState === 'wire';
            const isMatrixLit = animState === 'grid2x3' || isOrbiting;
            const isWrongChar = Boolean(hasError && isFilled && animState === 'idle');

            const boxBorderColor =
              isWireLit || isMatrixLit
                ? '#ef4444'
                : isActiveSlot
                  ? activeIdleBorderColor
                  : isFilled
                    ? isWrongChar
                      ? '#f59e0b' // amber for wrong digit
                      : '#ef4444' // crimson red for correct digit
                    : baseBorderColor;

            const boxBg =
              isOrbiting
                ? '#ef4444'
                : isWireLit || isMatrixLit
                  ? isLight
                    ? '#fee2e2'
                    : '#2b0a0a'
                  : isFilled
                    ? isWrongChar
                      ? (isLight ? '#fef3c7' : '#2b1d0a')
                      : (isLight ? '#fee2e2' : '#1c0c0c')
                    : baseBg;

            const boxShadow = isOrbiting
              ? '0px 0px 22px rgba(239, 68, 68, 0.8)'
              : isWireLit || isMatrixLit
                ? '0px 0px 16px rgba(239, 68, 68, 0.5)'
                : isFilled
                  ? isWrongChar
                    ? '0px 0px 14px rgba(245, 158, 11, 0.4)'
                    : '0px 0px 14px rgba(239, 68, 68, 0.35)'
                  : isActiveSlot
                    ? '0px 0px 14px rgba(239, 68, 68, 0.3)'
                    : '0px 2px 6px rgba(0, 0, 0, 0.08)';

            const boxDelay = animState === 'wire' ? 0.06 + i * 0.13 : 0;

            return (
              <motion.div
                key={i}
                initial={false}
                animate={{
                  x: targetX,
                  y: targetY,
                }}
                transition={{
                  x:
                    animState === 'grid2x3'
                      ? { type: 'spring', stiffness: 210, damping: 20, delay: i * 0.035 }
                      : { duration: 0.42, ease: [0.22, 1, 0.36, 1] },
                  y:
                    animState === 'grid2x3'
                      ? { type: 'spring', stiffness: 210, damping: 20, delay: i * 0.035 }
                      : { duration: 0.42, ease: [0.22, 1, 0.36, 1] },
                }}
                style={{ left: '50%', top: '50%', width: 0, height: 0 }}
                className="absolute flex items-center justify-center z-10"
              >
                <motion.div
                  initial={false}
                  animate={{
                    width: targetWidth,
                    height: targetHeight,
                    borderRadius: targetRadius,
                    scale:
                      animState === 'wire'
                        ? [1, 1.13, 1]
                        : targetScale,
                    opacity: targetOpacity,
                    borderColor: boxBorderColor,
                    backgroundColor: boxBg,
                    boxShadow: boxShadow,
                  }}
                  transition={{
                    width: { duration: 0.35, ease: 'easeOut' },
                    height: { duration: 0.35, ease: 'easeOut' },
                    borderRadius: { duration: 0.35, ease: 'easeOut' },
                    scale:
                      animState === 'wire'
                        ? { delay: boxDelay, duration: 0.36, times: [0, 0.45, 1] }
                        : { duration: 0.35, ease: 'easeInOut' },
                    opacity: { duration: 0.3 },
                    borderColor: { delay: boxDelay, duration: 0.25 },
                    backgroundColor: { delay: boxDelay, duration: 0.25 },
                    boxShadow: { delay: boxDelay, duration: 0.25 },
                  }}
                  className="relative shrink-0 flex items-center justify-center border-[1.5px] font-mono font-black overflow-hidden"
                >
                   {/* Campaign Node Protocol Label (visible when idle) */}
                  {animState === 'idle' && !isOrbiting && (
                    <div className="absolute top-1 text-[7px] font-bold tracking-wider uppercase opacity-60 z-20 select-none">
                      {['SMTP', 'DNS', 'DKIM', 'MX', 'SSL', 'TLS'][i]}
                    </div>
                  )}

                  {/* Realistic Water-Level Slow Fluid Fill (Crimson Red) */}
                  {isFilled && !isOrbiting && (
                    <motion.div
                      initial={{ height: '0%' }}
                      animate={{ height: '100%' }}
                      transition={{ duration: 0.5, ease: [0.25, 1, 0.5, 1] }}
                      className={`absolute bottom-0 left-0 right-0 z-0 pointer-events-none ${
                        isWrongChar
                          ? 'bg-gradient-to-t from-amber-600 via-amber-500 to-yellow-400 opacity-90 shadow-[0_0_18px_rgba(245,158,11,0.75)]'
                          : 'bg-gradient-to-t from-red-600 via-red-500 to-rose-500 opacity-90 shadow-[0_0_20px_rgba(239,68,68,0.8)]'
                      }`}
                    >
                      {/* Fluid meniscus ripple wave highlight at water level */}
                      <div className="absolute top-0 left-0 right-0 h-[2.5px] bg-white/60 shadow-[0_0_8px_#ffffff]" />
                    </motion.div>
                  )}

                  {/* Counter-rotate inner content during circular orbit so digits/dots stay upright or glow cleanly */}
                  <motion.div
                    animate={{
                      rotate: isOrbiting ? -720 : 0,
                      scale: isOrbiting ? 0.85 : 1,
                    }}
                    transition={{
                      rotate: isOrbiting
                        ? { duration: 1.85, ease: [0.42, 0, 0.18, 1] }
                        : { duration: 0 },
                      scale: { duration: 0.25 },
                    }}
                    className="flex flex-col items-center justify-center w-full h-full pt-2 z-10"
                  >
                    {isOrbiting ? (
                      <span className="w-2.5 h-2.5 rounded-full bg-white shadow-[0_0_8px_#ffffff]" />
                    ) : isFilled ? (
                      <motion.span
                        key={`digit-${i}-${char}`}
                        initial={{ scale: 0.2, opacity: 0, y: 12 }}
                        animate={{ scale: 1, opacity: 1, y: 0 }}
                        transition={{ type: 'spring', stiffness: 550, damping: 18 }}
                        className={`text-2xl font-black leading-none select-none drop-shadow-[0_1px_3px_rgba(0,0,0,0.3)] ${
                          isWrongChar
                            ? 'text-white'
                            : isWireLit || isMatrixLit
                              ? 'text-white'
                              : 'text-white'
                        }`}
                      >
                        {char}
                      </motion.span>
                    ) : isActiveSlot ? (
                      <motion.div
                        animate={{ opacity: [1, 0.2, 1] }}
                        transition={{ duration: 0.9, repeat: Infinity, ease: 'easeInOut' }}
                        className="w-[2px] h-5 rounded-full bg-red-500"
                      />
                    ) : (
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          isLight ? 'bg-slate-300' : 'bg-neutral-700'
                        }`}
                      />
                    )}
                  </motion.div>

                   {/* Delivery status indicator badge */}
                  {isFilled && !isOrbiting && animState === 'idle' && (
                    <div className="absolute bottom-1">
                      {isWrongChar ? (
                        <span className="w-1.5 h-1.5 rounded-full bg-red-500 block shadow-[0_0_6px_#ef4444]" />
                      ) : (
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 block shadow-[0_0_6px_#10b981]" />
                      )}
                    </div>
                  )}

                  {/* Wire node terminal pins during wire pass */}
                  {animState === 'wire' && (
                    <>
                      <motion.span
                        initial={{ opacity: 0, scale: 0 }}
                        animate={{ opacity: [0, 1, 0], scale: [0.5, 1.3, 1] }}
                        transition={{ delay: boxDelay, duration: 0.45 }}
                        className="absolute -left-[2px] w-1.5 h-2.5 rounded-r-full bg-emerald-400"
                      />
                      <motion.span
                        initial={{ opacity: 0, scale: 0 }}
                        animate={{ opacity: [0, 1, 0], scale: [0.5, 1.3, 1] }}
                        transition={{ delay: boxDelay + 0.08, duration: 0.45 }}
                        className="absolute -right-[2px] w-1.5 h-2.5 rounded-l-full bg-emerald-400"
                      />
                    </>
                  )}
                </motion.div>
              </motion.div>
            );
          })}
        </motion.div>

        {/* Stage 4: Final Glowing Verification Circle + Shockwaves + Animated Tick */}
        <AnimatePresence>
          {animState === 'done' && (
            <motion.div
              key="verify-circle-done"
              initial={{ opacity: 0, scale: 0.4 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              transition={{ type: 'spring', stiffness: 260, damping: 18 }}
              className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 flex items-center justify-center z-20"
            >
              {/* Expanding concentric shockwave pulse 1 */}
              <motion.div
                initial={{ scale: 0.7, opacity: 0.85 }}
                animate={{ scale: 2.15, opacity: 0 }}
                transition={{ duration: 1.05, ease: 'easeOut' }}
                className="absolute w-20 h-20 rounded-full border-2 border-emerald-400"
              />
              {/* Expanding concentric shockwave pulse 2 */}
              <motion.div
                initial={{ scale: 0.7, opacity: 0.7 }}
                animate={{ scale: 1.8, opacity: 0 }}
                transition={{ duration: 0.9, delay: 0.16, ease: 'easeOut' }}
                className="absolute w-20 h-20 rounded-full border border-teal-300"
              />

              {/* Rotating dashed outer precision halo */}
              <motion.svg
                viewBox="0 0 112 112"
                animate={{ rotate: 360 }}
                transition={{ duration: 6, repeat: Infinity, ease: 'linear' }}
                className="absolute w-[108px] h-[108px]"
              >
                <circle
                  cx="56"
                  cy="56"
                  r="50"
                  fill="none"
                  stroke="#34d399"
                  strokeWidth="1.5"
                  strokeOpacity="0.55"
                  strokeDasharray="14 8 4 8"
                  strokeLinecap="round"
                />
              </motion.svg>

              {/* Main glowing emerald circle */}
              <div className="relative w-[82px] h-[82px] rounded-full bg-gradient-to-br from-emerald-400 via-emerald-500 to-teal-500 flex items-center justify-center shadow-[0_0_38px_rgba(16,185,129,0.65)] ring-4 ring-emerald-400/25">
                <div className="absolute inset-1 rounded-full border border-white/30 pointer-events-none" />
                <motion.svg
                  viewBox="0 0 24 24"
                  className="w-10 h-10 text-white drop-shadow-[0_2px_6px_rgba(0,0,0,0.25)]"
                  initial={{ scale: 0.7, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ delay: 0.08, duration: 0.25 }}
                >
                  <motion.path
                    d="M4.5 12.5L9.5 17.5L19.5 6.5"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="3"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    initial={{ pathLength: 0 }}
                    animate={{ pathLength: 1 }}
                    transition={{ delay: 0.14, duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                  />
                </motion.svg>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Stage micro-status caption */}
      <AnimatePresence mode="wait">
        {showStageLabel && (
          <motion.div
            key={stageLabel}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.2 }}
            className={`absolute bottom-2.5 left-0 right-0 text-center text-[9px] font-bold tracking-[0.22em] uppercase pointer-events-none ${
              animState === 'done'
                ? 'text-emerald-500'
                : isLight
                  ? 'text-slate-500'
                  : 'text-emerald-400/80'
            }`}
          >
            {stageLabel}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
