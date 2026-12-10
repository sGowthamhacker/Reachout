import React, { useState, useRef, useEffect } from 'react';
import ReactMarkdown from 'react-markdown';
import { MessageSquare, X, Send, Bot, User, Loader2, Sparkles, Maximize2, Minimize2, Trash2, ArrowRight, Lock } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
}

interface AIChatAssistantProps {
  fetchWithAuth: (url: string, options?: RequestInit) => Promise<Response>;
  theme?: 'dark' | 'light';
  addToast?: (message: string, type: 'success' | 'error') => void;
  onForwardToComposeBody?: (body: string) => void;
  isConnected?: boolean;
  userRole?: string;
}

function PremiumPlaneIcon({ className = "w-6 h-6", glow = false, colorMode = "currentColor" }: { className?: string; glow?: boolean; colorMode?: "currentColor" | "gradient" }) {
  const strokeColor = colorMode === "gradient" ? "url(#premium-red-grad)" : "currentColor";
  const fillColor = colorMode === "gradient" ? "url(#premium-red-grad)" : "currentColor";
  return (
    <svg 
      viewBox="0 0 24 24" 
      fill="none" 
      stroke="currentColor" 
      strokeWidth="1.5" 
      strokeLinecap="round" 
      strokeLinejoin="round" 
      className={`${className} transition-colors duration-300`}
    >
      <defs>
        <linearGradient id="premium-red-grad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#ef4444" />
          <stop offset="100%" stopColor="#b91c1c" />
        </linearGradient>
        {glow && (
          <filter id="neon-glow" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="3" result="blur" />
            <feComposite in="SourceGraphic" in2="blur" operator="over" />
          </filter>
        )}
      </defs>
      <path 
        d="M22 2L11 13" 
        stroke={strokeColor} 
        strokeWidth="1.75"
        className="opacity-95"
      />
      <path 
        d="M22 2L15 22L11 13L2 9L22 2Z" 
        fill={fillColor} 
        fillOpacity={colorMode === "gradient" ? 0.15 : 0.08}
        stroke={strokeColor} 
        strokeWidth="1.75"
        style={glow ? { filter: 'url(#neon-glow)' } : undefined}
      />
      <path 
        d="M11 13L15 15L22 2" 
        stroke={strokeColor} 
        strokeWidth="1"
        strokeDasharray="1 1"
        className="opacity-70"
      />
    </svg>
  );
}

const PRESET_CHIPS = [
  { label: 'Catchy Subjects', prompt: 'Give me 5 catchy, high-open-rate subject lines for security disclosures or product announcements.' },
  { label: 'Follow-up Email', prompt: 'Draft a polite follow-up outreach email template to a system administrator who hasn\'t responded.' },
  { label: 'Spam Check', prompt: 'What are some common spam trigger words and formatting issues that I should avoid when crafting this email campaign?' },
  { label: 'Increase Conversion', prompt: 'Review my template text and suggest clear call-to-actions (CTAs) that will increase response rates.' }
];

const createInitialMessage = (): Message => ({ 
  id: 'initial-msg',
  role: 'assistant', 
  content: 'Hi! How can I help you with your email campaigns today?' 
});

export default function AIChatAssistant({ fetchWithAuth, theme = 'dark', addToast, onForwardToComposeBody, isConnected = false, userRole = 'admin' }: AIChatAssistantProps) {
  const isChatLocked = userRole === 'user' && !isConnected;
  const [isOpen, setIsOpen] = useState(false);
  const [isMaximized, setIsMaximized] = useState(false);
  const [messages, setMessages] = useState<Message[]>([createInitialMessage()]);
  const [input, setInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [isFlying, setIsFlying] = useState(false);
  const [isLaunching, setIsLaunching] = useState(false);
  const [trajectory, setTrajectory] = useState<{ startX: number; startY: number; endX: number; endY: number } | null>(null);
  const [hasNewBadge, setHasNewBadge] = useState(true);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const sendingRef = useRef(false);

  // Draggable states for Launcher and Panel
  const [windowWidth, setWindowWidth] = useState(typeof window !== 'undefined' ? window.innerWidth : 1024);

  useEffect(() => {
    const handleResize = () => {
      const w = window.innerWidth;
      setWindowWidth(w);
      if (w < 640) {
        setLauncherOffset({ x: 0, y: 0 });
        setPanelOffset({ x: 0, y: 0 });
      }
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const isMobile = windowWidth < 640;

  const [launcherOffset, setLauncherOffset] = useState({ x: 0, y: 0 });
  const [isDraggingLauncher, setIsDraggingLauncher] = useState(false);
  const dragStartLauncher = useRef({ x: 0, y: 0 });
  const currentOffsetLauncher = useRef({ x: 0, y: 0 });
  const dragTotalDistanceLauncher = useRef(0);

  const [panelOffset, setPanelOffset] = useState({ x: 0, y: 0 });
  const [isDraggingPanel, setIsDraggingPanel] = useState(false);
  const dragStartPanel = useRef({ x: 0, y: 0 });
  const currentOffsetPanel = useRef({ x: 0, y: 0 });

  const handlePointerDownLauncher = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (isLaunching) return;
    if (e.button !== 0 && e.pointerType === 'mouse') return; // Left click only for mice
    e.preventDefault();
    
    dragStartLauncher.current = { x: e.clientX, y: e.clientY };
    currentOffsetLauncher.current = { ...launcherOffset };
    setIsDraggingLauncher(true);
    dragTotalDistanceLauncher.current = 0;
    
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMoveLauncher = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (isLaunching) return;
    if (!isDraggingLauncher) return;
    e.preventDefault();
    
    const dx = e.clientX - dragStartLauncher.current.x;
    const dy = e.clientY - dragStartLauncher.current.y;
    
    dragTotalDistanceLauncher.current = Math.sqrt(dx * dx + dy * dy);
    
    const newX = currentOffsetLauncher.current.x + dx;
    const newY = currentOffsetLauncher.current.y + dy;
    
    // Bounds: Launcher is 56px wide. Starts at bottom-right (bottom-6, right-6).
    const minX = -window.innerWidth + 80;
    const maxX = 24;
    const minY = -window.innerHeight + 80;
    const maxY = 24;
    
    setLauncherOffset({
      x: Math.max(minX, Math.min(maxX, newX)),
      y: Math.max(minY, Math.min(maxY, newY))
    });
  };

  const handlePointerUpLauncher = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!isDraggingLauncher) return;
    setIsDraggingLauncher(false);
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch (err) {
      console.warn("Failed to release pointer capture", err);
    }
  };

  const handlePointerDownPanel = (e: React.PointerEvent<HTMLDivElement>) => {
    if (isMobile || e.button !== 0 || isMaximized) return; // Left click only, not maximized, not mobile
    
    const target = e.target as HTMLElement;
    if (target.closest('button') || target.closest('input') || target.closest('textarea') || target.closest('a')) {
      return;
    }
    
    e.preventDefault();
    
    dragStartPanel.current = { x: e.clientX, y: e.clientY };
    currentOffsetPanel.current = { ...panelOffset };
    setIsDraggingPanel(true);
    
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMovePanel = (e: React.PointerEvent<HTMLDivElement>) => {
    if (isMobile || !isDraggingPanel) return;
    e.preventDefault();
    
    const dx = e.clientX - dragStartPanel.current.x;
    const dy = e.clientY - dragStartPanel.current.y;
    
    const newX = currentOffsetPanel.current.x + dx;
    const newY = currentOffsetPanel.current.y + dy;
    
    // Bounds for panel (420px width on desktop)
    const minX = -window.innerWidth + 400;
    const maxX = 24;
    const minY = -window.innerHeight + 550;
    const maxY = 24;
    
    setPanelOffset({
      x: Math.max(minX, Math.min(maxX, newX)),
      y: Math.max(minY, Math.min(maxY, newY))
    });
  };

  const handlePointerUpPanel = (e: React.PointerEvent<HTMLDivElement>) => {
    if (isMobile) return;
    if (!isDraggingPanel) return;
    setIsDraggingPanel(false);
    e.currentTarget.releasePointerCapture(e.pointerId);
  };

  const isLight = theme === 'light';

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    // Smooth delay to allow rendering and animation to finish before scrolling
    const timer = setTimeout(() => {
      scrollToBottom();
    }, 100);
    return () => clearTimeout(timer);
  }, [messages, isTyping, isOpen, isMaximized]);

  useEffect(() => {
    const handleKeyPress = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyPress);
    return () => window.removeEventListener('keydown', handleKeyPress);
  }, []);

  const handleSend = async (customPrompt?: string) => {
    const promptToSend = customPrompt || input;
    if (!promptToSend.trim() || isTyping || sendingRef.current) return;
    
    sendingRef.current = true;
    const userMessageText = promptToSend.trim();
    if (!customPrompt) {
      setInput('');
    }
    
    const userMsgId = 'msg-' + Date.now() + '-user';
    const newUserMsg: Message = { id: userMsgId, role: 'user' as const, content: userMessageText };
    const currentMessages = [...messages, newUserMsg];
    
    setMessages(currentMessages);
    
    setIsTyping(true);

    try {
      const response = await fetchWithAuth('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: currentMessages.map(m => ({
            role: m.role,
            content: m.content
          }))
        })
      });

      const data = await response.json();
      const assistantMsgId = 'msg-' + Date.now() + '-assistant';
      
      if (response.ok && data.status === 'ok') {
        setMessages(prev => [...prev, { id: assistantMsgId, role: 'assistant', content: data.text }]);
      } else {
        const errorMsg = data.error || 'Sorry, I encountered an error. Please verify the configuration or try again.';
        setMessages(prev => [...prev, { id: assistantMsgId, role: 'assistant', content: errorMsg }]);
        if (addToast) addToast(errorMsg, 'error');
      }
    } catch (e: any) {
      console.error('Chat error:', e);
      const assistantErrorId = 'msg-' + Date.now() + '-error';
      const netErrorMsg = 'Sorry, I encountered an error communicating with the server: ' + (e.message || e);
      setMessages(prev => [...prev, { id: assistantErrorId, role: 'assistant', content: netErrorMsg }]);
      if (addToast) addToast('Network error during AI chat.', 'error');
    } finally {
      setIsTyping(false);
      sendingRef.current = false;
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleOpenChat = () => {
    if (isLaunching) return;

    const launcherEl = document.getElementById('ai-co-pilot-launcher');
    const logoEl = document.getElementById('top-logo-container');

    let sX = window.innerWidth - 48;
    let sY = window.innerHeight - 48;
    let eX = 48;
    let eY = 32;

    if (launcherEl) {
      const rect = launcherEl.getBoundingClientRect();
      sX = rect.left + rect.width / 2;
      sY = rect.top + rect.height / 2;
    }
    if (logoEl) {
      const rect = logoEl.getBoundingClientRect();
      eX = rect.left + rect.width / 2;
      eY = rect.top + rect.height / 2;
    }

    setTrajectory({ startX: sX, startY: sY, endX: eX, endY: eY });
    setIsLaunching(true);
    setHasNewBadge(false);

    setTimeout(() => {
      const event = new CustomEvent('campsec-airplane-landed');
      window.dispatchEvent(event);
      setTimeout(() => {
        setIsOpen(true);
        setIsLaunching(false);
        setTrajectory(null);
      }, 50);
    }, 1100);
  };

  const handleClearChat = () => {
    setMessages([createInitialMessage()]);
    setInput('');
    if (addToast) addToast('Chat history cleared.', 'success');
  };

  return (
    <>
      <AnimatePresence>
        {!isOpen && (
          <motion.button
            id="ai-co-pilot-launcher"
            initial={{ scale: 0, opacity: 0, rotate: -45 }}
            animate={isLaunching ? {
              scale: [1, 1.05, 0.85, 0],
              opacity: [1, 1, 0.8, 0],
            } : { 
              scale: 1, 
              opacity: 1,
              rotate: 0
            }}
            exit={{ 
              scale: 0,
              opacity: 0,
            }}
            transition={isLaunching ? {
              duration: 1.0,
              times: [0, 0.2, 0.6, 1],
              ease: "easeInOut"
            } : { 
              default: { type: 'spring', stiffness: 220, damping: 18 },
              x: { type: 'tween', duration: 0 },
              y: { type: 'tween', duration: 0 }
            }}
            whileHover={isDraggingLauncher ? undefined : { scale: 1.06 }}
            whileTap={isDraggingLauncher ? undefined : { scale: 0.95 }}
            onPointerDown={handlePointerDownLauncher}
            onPointerMove={handlePointerMoveLauncher}
            onPointerUp={handlePointerUpLauncher}
            onClick={() => {
              if (isLaunching) return;
              if (dragTotalDistanceLauncher.current < 6) {
                handleOpenChat();
              }
            }}
            style={{
              x: launcherOffset.x,
              y: launcherOffset.y,
              touchAction: 'none',
              cursor: isDraggingLauncher ? 'grabbing' : 'grab'
            }}
            className={`fixed bottom-6 right-6 p-4 rounded-full shadow-2xl flex items-center justify-center z-50 transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-red-500 focus:ring-offset-2 select-none group ${
              isLight 
                ? 'bg-red-650 text-white shadow-red-600/20 focus:ring-offset-white' 
                 : 'bg-red-600 text-white shadow-black focus:ring-offset-neutral-900'
            }`}
            title="CampSec AI Co-pilot (Drag to move)"
          >
            <motion.div
              animate={isLaunching ? {
                x: [0, -12, 35, 10, 180],
                y: [0, 8, -45, -80, -240],
                rotate: [-12, -5, -35, -15, -45],
                scale: [1, 1.1, 1.15, 0.9, 0.1],
                opacity: [1, 1, 1, 0.9, 0]
              } : {
                y: [0, -4, 0],
                x: [0, 2, 0]
              }}
              transition={isLaunching ? {
                duration: 1.0,
                times: [0, 0.2, 0.5, 0.7, 1],
                ease: "easeInOut"
              } : { 
                repeat: Infinity, 
                duration: 3, 
                ease: "easeInOut" 
              }}
              className="flex items-center justify-center pointer-events-none"
            >
              <PremiumPlaneIcon className={`w-6 h-6 -rotate-12 transition-transform duration-200 ${
                isDraggingLauncher ? '' : 'group-hover:translate-x-1.5 group-hover:-translate-y-1.5 group-hover:scale-110'
              }`} />
            </motion.div>
          </motion.button>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            id="ai-co-pilot-panel"
            initial={{ opacity: 0, y: 80, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 80, scale: 0.94 }}
            transition={{
              default: { type: 'spring', stiffness: 180, damping: 22 },
              x: { type: 'tween', duration: 0 },
              y: { type: 'tween', duration: 0 }
            }}
            style={{
              x: isMaximized ? 0 : panelOffset.x,
              y: isMaximized ? 0 : panelOffset.y,
              touchAction: 'none'
            }}
            className={`fixed bottom-0 right-0 sm:bottom-6 sm:right-6 border rounded-t-2xl sm:rounded-2xl shadow-2xl flex flex-col overflow-hidden z-[100] ${
              isLight 
                ? 'bg-white border-slate-200 shadow-slate-200/50 text-slate-800' 
                : 'bg-neutral-950 border-neutral-800 shadow-black text-neutral-200'
            } ${
              isMaximized 
                ? "w-full h-full sm:h-[750px] sm:w-[860px] sm:max-w-[95vw] sm:max-h-[85vh] transition-all duration-300 ease-out" 
                : "w-full sm:w-[420px] h-[85vh] sm:h-[600px]"
            }`}
          >
            {/* Header - Drag Handle */}
            <div 
              onPointerDown={handlePointerDownPanel}
              onPointerMove={handlePointerMovePanel}
              onPointerUp={handlePointerUpPanel}
              className={`p-4 border-b flex justify-between items-center shrink-0 select-none ${
                isMaximized ? '' : 'cursor-grab active:cursor-grabbing'
              } ${
                isLight ? 'bg-slate-50 border-slate-200' : 'bg-neutral-900 border-neutral-800'
              }`}
              title={isMaximized ? undefined : "Drag to move assistant"}
            >
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-red-650 flex items-center justify-center text-white shadow-sm overflow-hidden relative border border-red-700/25">
                  <PremiumPlaneIcon className="w-5 h-5 -rotate-12 text-white" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className={`font-semibold text-sm ${isLight ? 'text-slate-900' : 'text-white'}`}>Campa Sec 2.1</h3>
                    <span className={`text-[10px] px-1.5 py-0.5 rounded font-medium font-sans border ${
                      isLight 
                        ? 'bg-red-50 text-red-700 border-red-200' 
                        : 'bg-red-950/40 text-red-450 border-red-900/40'
                    }`}>Active</span>
                  </div>
                  <p className={`text-xs ${isLight ? 'text-slate-500' : 'text-neutral-400'}`}>Security Assistant</p>
                </div>
              </div>
              <div className="flex items-center gap-1">
                {/* Clear Chat Button */}
                {messages.length > 1 && (
                  <button
                    onClick={handleClearChat}
                    className={`transition-colors p-2 rounded-lg focus:outline-none ${
                      isLight 
                        ? 'text-slate-400 hover:text-slate-700 hover:bg-slate-200/60' 
                        : 'text-neutral-400 hover:text-white hover:bg-neutral-800'
                    }`}
                    title="Clear conversation"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
                {/* Maximize/Minimize toggle */}
                <button
                  onClick={() => setIsMaximized(!isMaximized)}
                  className={`transition-colors p-2 rounded-lg focus:outline-none ${
                    isLight 
                      ? 'text-slate-400 hover:text-slate-800 hover:bg-slate-200/60' 
                      : 'text-neutral-400 hover:text-white hover:bg-neutral-800'
                  }`}
                  title={isMaximized ? "Restore size" : "Maximize view"}
                >
                  {isMaximized ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
                </button>
                <button 
                  onClick={() => setIsOpen(false)}
                  className={`transition-colors p-2 rounded-lg focus:outline-none ${
                    isLight 
                      ? 'text-slate-400 hover:text-slate-800 hover:bg-slate-200/60' 
                      : 'text-neutral-400 hover:text-white hover:bg-neutral-800'
                  }`}
                  title="Close panel"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Split layout: Left is chat area, Right is tips & checklist when maximized */}
            <div className="flex-1 flex overflow-hidden min-h-0">
              {/* Chat column */}
              <div className={`flex-1 flex flex-col overflow-hidden min-h-0 bg-gradient-to-b ${
                isLight ? 'from-white to-slate-50' : 'from-neutral-950 to-neutral-900'
              }`}>
                {isChatLocked ? (
                  <div className="flex-1 flex flex-col items-center justify-center p-6 text-center" id="ai-chat-lock-screen">
                    <div className="w-16 h-16 bg-red-500/10 text-red-500 rounded-2xl flex items-center justify-center border border-red-500/20 mb-6 shadow-lg shadow-red-500/5 animate-pulse">
                      <Lock className="w-8 h-8" />
                    </div>
                    <h4 className={`text-base font-bold tracking-tight ${isLight ? 'text-slate-900' : 'text-white'}`}>
                      SMTP Handshake Required
                    </h4>
                    <p className={`text-xs mt-2 max-w-sm leading-relaxed ${isLight ? 'text-slate-500' : 'text-neutral-400'}`}>
                      To unlock the CampSec AI Campaign Coach, please complete your SMTP Configuration and verify the connection handshake first.
                    </p>
                    <div className="mt-6">
                      <span className="text-[10px] font-mono bg-red-500/10 text-red-500 border border-red-500/20 px-2 py-1 rounded">
                        SMTP CONNECTION HANDSHAKE REQUIRED
                      </span>
                    </div>
                  </div>
                ) : (
                  <>
                    {/* Chat Area */}
                    <div className="flex-1 overflow-y-auto p-4 space-y-4 scrollbar-none scroll-smooth">
                  <div className="space-y-4">
                    <AnimatePresence initial={false}>
                      {messages.map((msg) => (
                        <motion.div 
                          key={msg.id}
                          layout="position"
                          initial={{ opacity: 0, y: 25, scale: 0.96 }}
                          animate={{ opacity: 1, y: 0, scale: 1 }}
                          exit={{ opacity: 0, y: -20, scale: 0.95 }}
                          transition={{ 
                            type: 'spring', 
                            stiffness: 240, 
                            damping: 24, 
                            opacity: { duration: 0.25 } 
                          }}
                          className={`group relative flex items-start gap-2.5 max-w-[88%] ${msg.role === 'user' ? 'ml-auto flex-row-reverse' : ''}`}
                        >
                          <div className={`shrink-0 p-1.5 rounded-xl border ${
                            msg.role === 'user' 
                              ? (isLight ? 'bg-slate-100 text-slate-500 border-slate-200' : 'bg-neutral-800 text-neutral-400 border-neutral-700') 
                              : 'bg-red-650 text-white border-red-700/25'
                          }`}>
                            {msg.role === 'user' ? <User className="w-3.5 h-3.5" /> : <PremiumPlaneIcon className="w-3.5 h-3.5 -rotate-12 text-white" />}
                          </div>
                          <div className={`p-3.5 rounded-2xl text-sm leading-relaxed break-words overflow-hidden group/bubble relative ${
                            msg.role === 'user' 
                              ? 'bg-emerald-600 text-white rounded-tr-none shadow-md shadow-emerald-500/10 font-medium whitespace-pre-wrap' 
                              : (isLight 
                                  ? 'bg-white text-slate-800 border border-slate-200 shadow-sm' 
                                  : 'bg-neutral-900/95 text-neutral-200 border border-neutral-800 rounded-tl-none')
                          }`}>
                            {msg.role === 'assistant' ? (
                               <div className="markdown-content">
                                 <ReactMarkdown>{msg.content}</ReactMarkdown>
                               </div>
                            ) : (
                               <span>{msg.content}</span>
                            )}

                            {msg.role === 'assistant' && msg.id !== 'initial-msg' && (msg.content.includes('```') || /\bSubject:/i.test(msg.content) || msg.content.length > 60) && (
                              <div className="mt-3 pt-3 border-t border-slate-100 dark:border-neutral-800 flex justify-end">
                                <button
                                  onClick={() => {
                                    const templateMatch = msg.content.match(/```(?:\w+)?\s*\n?([\s\S]*?)```/);
                                    let contentToForward = templateMatch ? templateMatch[1].trim() : msg.content;
                                    
                                    contentToForward = contentToForward
                                      .replace(/^(?:email-template|markdown|text|email|template)\b\s*/i, '')
                                      .replace(/^#+\s+/gm, '')
                                      .replace(/\*\*/g, '')
                                      .replace(/__/g, '')
                                      .replace(/\[\s*email-template\s*\]/i, '')
                                      .replace(/^Subject:\s*/i, 'Subject: ')
                                      .trim();

                                    onForwardToComposeBody?.(contentToForward);
                                    addToast?.('AI content forwarded to Compose.', 'success');
                                    setIsOpen(false);
                                  }}
                                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[10px] font-bold tracking-wider transition-all shadow-sm border ${
                                    isLight 
                                      ? 'bg-slate-50 hover:bg-red-50 text-slate-500 hover:text-red-600 border-slate-200' 
                                      : 'bg-neutral-800 hover:bg-red-500/10 text-neutral-400 hover:text-red-400 border-neutral-700'
                                  }`}
                                >
                                  <PremiumPlaneIcon className="w-3.5 h-3.5" />
                                  FORWARD TO COMPOSE
                                </button>
                              </div>
                            )}
                          </div>
                        </motion.div>
                      ))}
                    </AnimatePresence>

                     {isTyping && (
                      <motion.div 
                        initial={{ opacity: 0, y: 15 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0 }}
                        className="flex items-start gap-2.5 max-w-[85%]"
                      >
                        <div className="shrink-0 p-1.5 rounded-xl border bg-red-650 text-white border-red-700/25">
                          <PremiumPlaneIcon className="w-3.5 h-3.5 -rotate-12 text-white" />
                        </div>
                        <div className={`p-4 rounded-2xl rounded-tl-none flex items-center gap-2 border shadow-sm ${
                          isLight ? 'bg-white text-slate-700 border-slate-200' : 'bg-neutral-900 text-neutral-400 border-neutral-800'
                        }`}>
                          <Loader2 className="w-4 h-4 animate-spin text-red-500" />
                          <span className="text-xs font-sans font-medium">Generating email tactics...</span>
                        </div>
                      </motion.div>
                    )}
                  </div>

                  {/* Suggestion Chips */}
                  {messages.length === 1 && !isTyping && (
                    <motion.div 
                      initial={{ opacity: 0, y: 15 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 0.15 }}
                      className="pt-2"
                    >
                      <p className={`text-xs font-semibold uppercase tracking-wider mb-2.5 px-1 ${
                        isLight ? 'text-slate-400' : 'text-neutral-500'
                      }`}>Quick Start Prompts</p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {PRESET_CHIPS.map((chip, idx) => (
                          <motion.button
                            key={idx}
                            whileHover={{ scale: 1.015, translateY: -1 }}
                            whileTap={{ scale: 0.985 }}
                            transition={{ type: 'spring', stiffness: 350, damping: 25 }}
                            onClick={() => handleSend(chip.prompt)}
                            className={`text-left p-3.5 rounded-xl text-xs transition-colors focus:outline-none border ${
                              isLight 
                                ? 'bg-white hover:bg-slate-100/50 border-slate-200 hover:border-slate-300 text-slate-600' 
                                : 'bg-neutral-900 hover:bg-neutral-800/80 border-neutral-800 hover:border-neutral-700 text-neutral-300'
                            }`}
                          >
                            <span className={`font-semibold block mb-1 ${isLight ? 'text-slate-800' : 'text-neutral-200'}`}>{chip.label}</span>
                            <span className={`line-clamp-2 leading-normal ${isLight ? 'text-slate-500' : 'text-neutral-500'}`}>{chip.prompt}</span>
                          </motion.button>
                        ))}
                      </div>
                    </motion.div>
                  )}
                  <div ref={messagesEndRef} />
                </div>

                {/* Input Area */}
                <div className={`p-4 border-t shrink-0 ${
                  isLight ? 'bg-white border-slate-200' : 'bg-neutral-950 border-neutral-800'
                }`}>
                  <div className="relative flex items-center">
                    <textarea
                      value={input}
                      onChange={(e) => setInput(e.target.value)}
                      onKeyDown={handleKeyDown}
                      placeholder="Type a query or prompt..."
                      className={`w-full border rounded-xl pl-4 pr-12 py-3.5 text-sm transition-colors resize-none h-[48px] max-h-[100px] scrollbar-none ${
                        isLight 
                          ? 'bg-slate-50 border-slate-200 text-slate-900 placeholder-slate-400 focus:border-red-500 focus:bg-white' 
                          : 'bg-neutral-900 border-neutral-800 text-white placeholder-neutral-500 focus:border-red-500'
                      }`}
                      rows={1}
                    />
                    <button
                      onClick={() => handleSend()}
                      disabled={!input.trim() || isTyping}
                      className={`absolute right-2 p-2 transition-colors rounded-lg flex items-center justify-center ${
                        isLight 
                          ? 'text-red-650 hover:bg-slate-100 disabled:bg-transparent disabled:text-slate-300' 
                          : 'text-red-450 hover:bg-neutral-800 disabled:bg-transparent disabled:text-neutral-600'
                      }`}
                      title="Send message"
                    >
                      <PremiumPlaneIcon className="w-4 h-4 -rotate-12" />
                    </button>
                  </div>
                  <div className={`flex justify-between items-center mt-2 px-1 text-[10px] font-sans select-none ${
                    isLight ? 'text-slate-400' : 'text-neutral-500'
                  }`}>
                    <span>Hold Shift + Enter for new lines</span>
                    <span>Press escape to close</span>
                  </div>
                </div>
                  </>
                )}
              </div>

            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {trajectory && (
          <>
            {/* Primary/Lead Premium Airplane */}
            <motion.div
              key="trajectory-plane-lead"
              initial={{ 
                position: 'fixed',
                left: 0,
                top: 0,
                x: trajectory.startX,
                y: trajectory.startY,
                rotate: -45,
                scale: 1,
                opacity: 0,
                zIndex: 99999,
                pointerEvents: 'none',
              }}
              animate={{
                x: [
                  trajectory.startX, 
                  trajectory.startX - (trajectory.startX - trajectory.endX) * 0.35,
                  trajectory.startX - (trajectory.startX - trajectory.endX) * 0.75,
                  trajectory.endX - 10
                ],
                y: [
                  trajectory.startY, 
                  trajectory.startY - (trajectory.startY - trajectory.endY) * 0.55,
                  trajectory.startY - (trajectory.startY - trajectory.endY) * 0.9,
                  trajectory.endY - 10
                ],
                rotate: [-45, -75, -115, -45],
                scale: [1, 1.45, 1.15, 0.6],
                opacity: [0, 1, 1, 0.85, 0],
              }}
              transition={{
                duration: 1.1,
                times: [0, 0.3, 0.75, 1],
                ease: [0.25, 1, 0.5, 1]
              }}
              className="text-red-500 saturate-150 drop-shadow-[0_0_20px_rgba(239,68,68,0.85)] flex items-center justify-center pointer-events-none animate-pulse"
            >
              <PremiumPlaneIcon className="w-8 h-8" glow={true} colorMode="gradient" />
            </motion.div>

            {/* Premium Ghost Trail 1 */}
            <motion.div
              key="trajectory-plane-trail-1"
              initial={{ 
                position: 'fixed',
                left: 0,
                top: 0,
                x: trajectory.startX,
                y: trajectory.startY,
                rotate: -45,
                scale: 0.8,
                opacity: 0,
                zIndex: 99998,
                pointerEvents: 'none',
              }}
              animate={{
                x: [
                  trajectory.startX, 
                  trajectory.startX - (trajectory.startX - trajectory.endX) * 0.35,
                  trajectory.startX - (trajectory.startX - trajectory.endX) * 0.75,
                  trajectory.endX - 10
                ],
                y: [
                  trajectory.startY, 
                  trajectory.startY - (trajectory.startY - trajectory.endY) * 0.55,
                  trajectory.startY - (trajectory.startY - trajectory.endY) * 0.9,
                  trajectory.endY - 10
                ],
                rotate: [-45, -75, -115, -45],
                scale: [0.8, 1.25, 0.95, 0.5],
                opacity: [0, 0.6, 0.6, 0.5, 0],
              }}
              transition={{
                duration: 1.1,
                delay: 0.06,
                times: [0, 0.3, 0.75, 1],
                ease: [0.25, 1, 0.5, 1]
              }}
              className="text-red-400 saturate-100 drop-shadow-[0_0_12px_rgba(239,68,68,0.5)] flex items-center justify-center pointer-events-none"
            >
              <PremiumPlaneIcon className="w-7 h-7" colorMode="gradient" />
            </motion.div>

            {/* Premium Ghost Trail 2 */}
            <motion.div
              key="trajectory-plane-trail-2"
              initial={{ 
                position: 'fixed',
                left: 0,
                top: 0,
                x: trajectory.startX,
                y: trajectory.startY,
                rotate: -45,
                scale: 0.6,
                opacity: 0,
                zIndex: 99997,
                pointerEvents: 'none',
              }}
              animate={{
                x: [
                  trajectory.startX, 
                  trajectory.startX - (trajectory.startX - trajectory.endX) * 0.35,
                  trajectory.startX - (trajectory.startX - trajectory.endX) * 0.75,
                  trajectory.endX - 10
                ],
                y: [
                  trajectory.startY, 
                  trajectory.startY - (trajectory.startY - trajectory.endY) * 0.55,
                  trajectory.startY - (trajectory.startY - trajectory.endY) * 0.9,
                  trajectory.endY - 10
                ],
                rotate: [-45, -75, -115, -45],
                scale: [0.6, 1.05, 0.75, 0.4],
                opacity: [0, 0.35, 0.35, 0.25, 0],
              }}
              transition={{
                duration: 1.1,
                delay: 0.12,
                times: [0, 0.3, 0.75, 1],
                ease: [0.25, 1, 0.5, 1]
              }}
              className="text-red-400 opacity-60 flex items-center justify-center pointer-events-none"
            >
              <PremiumPlaneIcon className="w-6 h-6" colorMode="gradient" />
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </>
  );
}
