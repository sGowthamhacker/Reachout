import React, { useState, useEffect } from 'react';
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
  RefreshCw
} from 'lucide-react';

interface LoginProps {
  onLogin: (role: string, email: string) => void;
}

interface MiniToast {
  id: string;
  message: string;
  type: 'success' | 'error' | 'info';
}

export default function Login({ onLogin }: LoginProps) {
  const [email, setEmail] = useState('');
  const [token, setToken] = useState('');
  const [step, setStep] = useState<'email' | 'token'>('email');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [rememberMe, setRememberMe] = useState(false);
  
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
    
    setIsLoading(true);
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
        setStep('token');
      } else {
        const errorMsg = data?.error || 'Failed to send verification code.';
        setError(errorMsg);
        addToast(errorMsg, "error");
        // Reset verifications
        resetVerifications();
      }
    } catch (err: any) {
      const errMsg = err.message || 'Connection timeout. Please check SMTP settings.';
      setError(errMsg);
      addToast(errMsg, "error");
      resetVerifications();
    } finally {
      setIsLoading(false);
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
    if (!token) return;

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
        addToast("Sign-in verification approved. Redirecting database...", "success");
        localStorage.setItem('isAuthenticated', 'true');
        setTimeout(() => {
          onLogin(data.role || 'user', email);
        }, 1000);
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

  return (
    <div className="min-h-screen bg-[#07070a] flex items-center justify-center p-4 relative overflow-hidden select-none">
      {/* Background visual graphics */}
      <div className="absolute inset-0 bg-[linear-gradient(to_right,#1f1f2e0a_1px,transparent_1px),linear-gradient(to_bottom,#1f1f2e0a_1px,transparent_1px)] bg-[size:32px_32px] pointer-events-none" />
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[550px] h-[550px] bg-red-600/5 rounded-full blur-[140px] pointer-events-none animate-pulse" style={{ animationDuration: '8s' }} />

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
              className="flex items-center gap-3 px-4 py-3.5 bg-neutral-900 border border-neutral-800 shadow-[0_12px_40px_rgba(0,0,0,0.7)] rounded-2xl min-w-[280px] max-w-sm pointer-events-auto"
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
              
              <span className="flex-1 text-xs font-semibold text-neutral-200 tracking-tight leading-normal">
                {toast.message}
              </span>

              <button 
                onClick={() => removeToast(toast.id)}
                className="text-neutral-500 hover:text-white transition-colors"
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
        transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
        className="w-full max-w-[460px] bg-neutral-950/75 backdrop-blur-2xl border border-neutral-800 rounded-2xl overflow-hidden shadow-2xl relative z-10"
      >
        <div className="absolute top-0 inset-x-0 h-[2px] bg-gradient-to-r from-transparent via-red-500/50 to-transparent" />
        
        <div className="p-8">
          {/* Exact Brand Logo & Typography Layout */}
          <div className="flex flex-col items-center mb-7">
            <div className="relative group mb-4">
              <div className="absolute -inset-1.5 bg-red-600/30 rounded-2xl blur-lg opacity-40 group-hover:opacity-70 transition duration-500" />
              
              {/* Box rounded in beautiful red with Send icon matching top-logo-container exactly */}
              <div className="relative w-14 h-14 rounded-2xl bg-red-600 flex items-center justify-center text-white shadow-lg overflow-hidden">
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
                  <Send className="w-7 h-7 text-white" strokeWidth={2.5} />
                </motion.div>
                <span className="absolute inset-x-0 top-0 h-[30%] bg-gradient-to-b from-white/15 to-transparent pointer-events-none" />
              </div>
            </div>
            
            <div className="flex flex-col items-center text-center">
              <h1 className="text-2xl font-bold tracking-tight text-white flex items-center gap-2">
                CampSec <span className="text-[10px] tracking-widest font-mono text-red-500 bg-red-500/10 px-2 py-0.5 rounded border border-red-500/20 uppercase">Portal</span>
              </h1>
              <p className="text-neutral-400 text-[11px] mt-1.5 tracking-wide font-medium">Verify your email address to access your campaign workspace</p>
            </div>
          </div>

          <AnimatePresence mode="wait">
            {step === 'email' ? (
              <motion.div
                key="email-step"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.2 }}
                className="space-y-5"
              >
                <form onSubmit={handleRequestToken} className="space-y-4">
                  <div>
                    <label className="block text-[10px] font-bold text-neutral-400 mb-1.5 uppercase tracking-widest">
                      Email Address
                    </label>
                    <div className="relative group">
                      <div className="absolute left-3.5 top-1/2 -translate-y-1/2 text-neutral-500 group-focus-within:text-red-500 transition-colors">
                        <Mail className="w-4 h-4" />
                      </div>
                      <input 
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="name@domain.com"
                        className="w-full bg-neutral-950/80 border border-neutral-800/80 group-hover:border-neutral-700/80 focus:border-red-500/50 rounded-xl py-3 pl-11 pr-4 text-sm text-neutral-100 placeholder:text-neutral-600 focus:outline-none focus:ring-4 focus:ring-red-500/5 transition-all"
                        required
                        disabled={isLoading}
                      />
                    </div>
                  </div>

                  {/* Multi-Strategy Captcha Verification selector as requested */}
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <label className="block text-[10px] font-bold text-neutral-400 uppercase tracking-widest">
                        Verify You Are Human
                      </label>
                      <span className="text-[9px] text-neutral-500 font-medium">Select Verification Style</span>
                    </div>

                    {/* Method Tabs */}
                    <div className="flex border border-neutral-800/80 bg-neutral-950/90 rounded-lg p-0.5 gap-0.5">
                      {[
                        { id: 'slider', label: 'Swipe Lock' },
                        { id: 'checkbox', label: 'One-Tap Check' },
                        { id: 'math', label: 'Simple Math' }
                      ].map((tab) => (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => {
                            setCaptchaType(tab.id as 'slider' | 'checkbox' | 'math');
                            // Reset state slightly to let them do it fresh unless already verified
                            if (tab.id === 'slider' && isSliderComplete) setIsCaptchaSolved(true);
                            else if (tab.id === 'checkbox' && isCheckboxChecked) setIsCaptchaSolved(true);
                            else if (tab.id === 'math' && captchaAnswer) {
                              setIsCaptchaSolved(parseInt(captchaAnswer) === (captcha.a + captcha.b));
                            } else {
                              setIsCaptchaSolved(false);
                            }
                          }}
                          className={`flex-1 text-[10px] py-1.5 rounded-md font-medium tracking-wide transition-all cursor-pointer ${
                            captchaType === tab.id 
                              ? 'bg-neutral-800 text-white font-semibold' 
                              : 'text-neutral-500 hover:text-neutral-300 hover:bg-neutral-900/40'
                          }`}
                        >
                          {tab.label}
                        </button>
                      ))}
                    </div>

                    {/* Dynamic Captcha Interface Display */}
                    <div className="bg-neutral-950/90 border border-neutral-800/80 rounded-xl p-4 min-h-[76px] flex flex-col justify-center">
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
                            <div className="relative w-full h-12 bg-neutral-900 border border-neutral-800/80 rounded-xl flex items-center justify-center overflow-hidden">
                              {/* Track Indicator Text */}
                              <div className="absolute inset-x-0 mx-auto flex items-center justify-center pointer-events-none select-none text-[11px] font-medium text-neutral-400 tracking-wide uppercase">
                                {isSliderComplete ? (
                                  <span className="text-emerald-400 font-semibold flex items-center gap-1.5 animate-pulse">
                                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" /> Verification Success
                                  </span>
                                ) : (
                                  "Slide to unlock"
                                )}
                              </div>
                              
                              {/* Slider track highlighter */}
                              <div 
                                className="absolute left-0 top-0 bottom-0 bg-red-600/10 pointer-events-none transition-all duration-75"
                                style={{ width: `${sliderVal}%` }}
                              />

                              {/* Interactive range input */}
                              <input 
                                type="range"
                                min="0"
                                max="100"
                                value={sliderVal}
                                disabled={isSliderComplete}
                                onChange={(e) => {
                                  const val = parseInt(e.target.value);
                                  setSliderVal(val);
                                  if (val >= 96) {
                                    setSliderVal(100);
                                    setIsSliderComplete(true);
                                    setIsCaptchaSolved(true);
                                    addToast("Swipe security verify successful.", "success");
                                  }
                                }}
                                onMouseUp={() => {
                                  if (!isSliderComplete) {
                                    setSliderVal(0); // bounce back
                                  }
                                }}
                                onTouchEnd={() => {
                                  if (!isSliderComplete) {
                                    setSliderVal(0); // bounce back on touch screen
                                  }
                                }}
                                className="absolute inset-0 w-full h-full opacity-0 cursor-grab active:cursor-grabbing disabled:cursor-default"
                              />

                              {/* Sliding visual Knob */}
                              <div 
                                className="absolute left-1 top-1 bottom-1 w-10 rounded-lg bg-red-600 flex items-center justify-center text-white shadow-md pointer-events-none select-none transition-all duration-75"
                                style={{ left: `calc(${sliderVal}% - ${sliderVal / 100 * 40}px)` }}
                              >
                                {isSliderComplete ? (
                                  <Check className="w-4 h-4 text-white" strokeWidth={3} />
                                ) : (
                                  <ArrowRight className="w-4 h-4 text-white" />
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
                              className="w-full bg-neutral-900/40 hover:bg-neutral-900/80 border border-neutral-800 rounded-xl p-3 flex  items-center justify-between cursor-pointer transition-all duration-200"
                            >
                              <div className="flex items-center gap-3">
                                <div className={`w-6 h-6 rounded-md border flex items-center justify-center transition-all duration-300 shrink-0 ${
                                  isCheckboxChecked 
                                    ? 'bg-emerald-500 border-emerald-400 text-neutral-950' 
                                    : 'bg-neutral-950 border-neutral-700 hover:border-neutral-500'
                                }`}>
                                  {isCheckingBox ? (
                                    <Loader2 className="w-3.5 h-3.5 animate-spin text-red-500" />
                                  ) : isCheckboxChecked ? (
                                    <Check className="w-4.5 h-4.5" strokeWidth={3} />
                                  ) : null}
                                </div>
                                <span className="text-xs text-neutral-300 font-medium select-none text-left">
                                  I verify that I am an authorized sender
                                </span>
                              </div>
                              <div className="flex flex-col items-end opacity-60 ml-2">
                                <ShieldCheck className="w-4 h-4 text-red-500" />
                                <span className="text-[8px] font-mono tracking-wider text-neutral-400 mt-0.5">CampSec</span>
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
                            className="flex items-center justify-between gap-4"
                          >
                            <div className="flex-1">
                              <div className="text-[9px] text-neutral-500 uppercase tracking-widest font-mono">Security Sum</div>
                              <div className="text-xs text-white mt-0.5">
                                Please solve: <span className="text-red-400 font-bold">{captcha.a} + {captcha.b} =</span>
                              </div>
                            </div>
                            
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={handleRefreshMath}
                                title="Regenerate Security Sum"
                                className="p-1.5 rounded-lg bg-neutral-900 border border-neutral-800 hover:border-neutral-700 text-neutral-500 hover:text-white transition-all cursor-pointer active:scale-90"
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
                                  className="w-20 bg-neutral-900 border border-neutral-700/80 rounded-lg py-1.5 px-2 text-center text-xs font-mono text-white focus:outline-none focus:border-red-500/50 transition-all placeholder:text-neutral-600"
                                  required
                                  disabled={isLoading}
                                />
                                {isCaptchaSolved && (
                                  <div className="absolute -top-1.5 -right-1.5 bg-emerald-500 text-neutral-950 w-4 h-4 rounded-full flex items-center justify-center shadow-lg shadow-emerald-500/20">
                                    <Check className="w-2.5 h-2.5" strokeWidth={3.5} />
                                  </div>
                                )}
                              </div>
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  </div>

                  {error && (
                    <motion.div 
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      className="text-xs text-red-400 bg-red-950/20 border border-red-900/30 rounded-xl p-3 flex items-start gap-2.5"
                    >
                      <AlertCircle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
                      <span className="flex-1">{error}</span>
                    </motion.div>
                  )}

                  <button 
                    type="submit"
                    disabled={isLoading || !email.trim() || !isCaptchaSolved}
                    className="w-full bg-white hover:bg-neutral-100 disabled:bg-neutral-900 disabled:opacity-20 text-neutral-950 text-xs font-black uppercase tracking-wider py-3.5 px-4 rounded-xl flex items-center justify-center gap-2 transition-all cursor-pointer active:scale-[0.98]"
                  >
                    {isLoading ? (
                      <Loader2 className="w-4 h-4 animate-spin text-neutral-950" />
                    ) : (
                      <>
                        Send Verification Code
                        <ArrowRight className="w-3.5 h-3.5" />
                      </>
                    )}
                  </button>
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
                <form onSubmit={handleVerifyToken} className="space-y-4">
                  <div>
                    <label className="block text-[10px] font-bold text-neutral-400 mb-1.5 uppercase tracking-widest">
                      Enter Verification Code
                    </label>
                    <div className="relative group">
                      <div className="absolute left-3.5 top-1/2 -translate-y-1/2 text-neutral-500 group-focus-within:text-red-500 transition-colors">
                        <KeyRound className="w-4 h-4" />
                      </div>
                      <input 
                        type="text"
                        maxLength={6}
                        value={token}
                        onChange={(e) => setToken(e.target.value.replace(/[^0-9]/g, ''))}
                        placeholder="••••••"
                        className="w-full bg-neutral-950/85 border border-neutral-800 focus:border-red-500/50 rounded-xl py-3 pl-11 pr-4 text-white font-mono text-lg tracking-[10px] text-center focus:outline-none focus:ring-4 focus:ring-red-500/5 transition-all placeholder:text-neutral-800"
                        required
                        disabled={isLoading}
                        autoFocus
                      />
                    </div>
                    <p className="text-[10px] text-neutral-500 mt-2 text-center">
                      A code has been sent to <span className="text-neutral-300 font-semibold">{email}</span>. Please verify immediately.
                    </p>
                  </div>

                  <div className="flex items-center gap-2.5 px-1 py-1">
                    <button
                      type="button"
                      id="remember-me-toggle"
                      onClick={() => setRememberMe(!rememberMe)}
                      className="flex items-center gap-2 text-neutral-400 hover:text-white transition-colors cursor-pointer text-left"
                    >
                      <div className={`w-4 h-4 rounded border flex items-center justify-center transition-all ${rememberMe ? 'bg-red-600 border-red-500 text-white' : 'border-neutral-700 bg-neutral-950'}`}>
                        {rememberMe && <Check className="w-3 h-3" strokeWidth={3} />}
                      </div>
                      <span className="text-xs select-none">Remember access for 30 days</span>
                    </button>
                  </div>

                  {error && (
                    <motion.div 
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      className="text-xs text-red-500 bg-red-950/20 border border-red-900/30 rounded-xl p-3 flex items-center gap-2"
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
                        resetVerifications();
                      }}
                      className="flex-1 bg-neutral-900 hover:bg-neutral-800 border border-neutral-800 text-neutral-200 text-xs font-bold uppercase tracking-wider py-3 px-4 rounded-xl transition-all cursor-pointer active:scale-[0.98]"
                      disabled={isLoading}
                    >
                      Back
                    </button>
                    <button 
                      type="submit"
                      disabled={isLoading || token.length !== 6}
                      className="flex-[2] bg-red-600 hover:bg-red-500 text-white text-xs font-bold uppercase tracking-wider py-3 px-4 rounded-xl flex items-center justify-center gap-1.5 transition-all cursor-pointer active:scale-[0.98] disabled:opacity-30 disabled:cursor-not-allowed"
                    >
                      {isLoading ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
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
        <div className="bg-neutral-950 border-t border-neutral-900 px-8 py-4.5 font-sans text-[10px] text-neutral-500 flex justify-between uppercase tracking-wider leading-none">
          <span className="flex items-center gap-1.5"><Lock className="w-3.5 h-3.5 text-neutral-500" /> Protected Portal</span>
          <span>CampSec Verification</span>
        </div>
      </motion.div>
    </div>
  );
}
