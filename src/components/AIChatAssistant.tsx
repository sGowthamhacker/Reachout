import React, { useState, useRef, useEffect } from 'react';
import { MessageSquare, X, Send, Bot, User, Loader2, Sparkles, Maximize2, Minimize2, Trash2 } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
}

interface AIChatAssistantProps {
  fetchWithAuth: (url: string, options?: RequestInit) => Promise<Response>;
  theme?: 'dark' | 'light';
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

export default function AIChatAssistant({ fetchWithAuth, theme = 'dark' }: AIChatAssistantProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [isMaximized, setIsMaximized] = useState(false);
  const [messages, setMessages] = useState<Message[]>([createInitialMessage()]);
  const [input, setInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [hasNewBadge, setHasNewBadge] = useState(true);
  const messagesEndRef = useRef<HTMLDivElement>(null);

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
    if (!promptToSend.trim() || isTyping) return;
    
    const userMessageText = promptToSend.trim();
    if (!customPrompt) {
      setInput('');
    }
    
    const userMsgId = 'msg-' + Date.now() + '-user';
    const updatedMessages = [...messages, { id: userMsgId, role: 'user' as const, content: userMessageText }];
    setMessages(updatedMessages);
    setIsTyping(true);

    try {
      const response = await fetchWithAuth('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: updatedMessages.map(m => ({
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
        setMessages(prev => [...prev, { id: assistantMsgId, role: 'assistant', content: data.error || 'Sorry, I encountered an error. Please verify the configuration or try again.' }]);
      }
    } catch (e: any) {
      console.error('Chat error:', e);
      const assistantErrorId = 'msg-' + Date.now() + '-error';
      setMessages(prev => [...prev, { id: assistantErrorId, role: 'assistant', content: 'Sorry, I encountered an error communicating with the server: ' + (e.message || e) }]);
    } finally {
      setIsTyping(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleOpenChat = () => {
    setIsOpen(true);
    setHasNewBadge(false);
  };

  const handleClearChat = () => {
    setMessages([createInitialMessage()]);
    setInput('');
  };

  return (
    <>
      <AnimatePresence>
        {!isOpen && (
          <motion.button
            id="ai-co-pilot-launcher"
            initial={{ scale: 0, opacity: 0, rotate: -45 }}
            animate={{ scale: 1, opacity: 1, rotate: 0 }}
            exit={{ scale: 0, opacity: 0, rotate: 45 }}
            transition={{ type: 'spring', stiffness: 220, damping: 18 }}
            onClick={handleOpenChat}
            className={`fixed bottom-6 right-6 p-4 rounded-full shadow-2xl flex items-center justify-center z-50 transition-colors focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:ring-offset-2 group ${
              isLight 
                ? 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-emerald-600/20 focus:ring-offset-white' 
                : 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-emerald-950/40 focus:ring-offset-neutral-900'
            }`}
            title="AI Co-pilot Assistant"
          >
            {hasNewBadge && (
              <span className="absolute -top-1 -right-1 flex h-3.5 w-3.5">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-3.5 w-3.5 bg-emerald-500"></span>
              </span>
            )}
            <Sparkles className="w-6 h-6 group-hover:rotate-12 transition-transform duration-300" />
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
            transition={{ type: 'spring', stiffness: 180, damping: 22 }}
            className={`fixed bottom-0 right-0 sm:bottom-6 sm:right-6 border rounded-t-2xl sm:rounded-2xl shadow-2xl flex flex-col overflow-hidden z-[100] transition-all duration-300 ease-out ${
              isLight 
                ? 'bg-white border-slate-200 shadow-slate-200/50 text-slate-800' 
                : 'bg-neutral-950 border-neutral-800 shadow-black text-neutral-200'
            } ${
              isMaximized 
                ? "w-full h-full sm:h-[750px] sm:w-[860px] sm:max-w-[95vw] sm:max-h-[85vh]" 
                : "w-full sm:w-[420px] h-[85vh] sm:h-[600px]"
            }`}
          >
            {/* Header */}
            <div className={`p-4 border-b flex justify-between items-center shrink-0 ${
              isLight ? 'bg-slate-50 border-slate-200' : 'bg-neutral-900 border-neutral-800'
            }`}>
              <div className="flex items-center gap-3">
                <div className={`p-2 rounded-xl border ${
                  isLight 
                    ? 'bg-emerald-50 text-emerald-600 border-emerald-200/60' 
                    : 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                }`}>
                  <Bot className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className={`font-semibold text-sm ${isLight ? 'text-slate-900' : 'text-white'}`}>Campa Sec 2.1</h3>
                    <span className={`text-[10px] px-1.5 py-0.5 rounded font-medium font-sans border ${
                      isLight 
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200' 
                        : 'bg-emerald-950 text-emerald-400 border-emerald-800/50'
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
                        ? 'text-slate-400 hover:text-red-500 hover:bg-slate-200/60' 
                        : 'text-neutral-400 hover:text-red-400 hover:bg-neutral-800'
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
                          className={`flex items-start gap-2.5 max-w-[88%] ${msg.role === 'user' ? 'ml-auto flex-row-reverse' : ''}`}
                        >
                          <div className={`shrink-0 p-1.5 rounded-xl border ${
                            msg.role === 'user' 
                              ? (isLight ? 'bg-slate-100 text-slate-500 border-slate-200' : 'bg-neutral-800 text-neutral-400 border-neutral-700') 
                              : (isLight ? 'bg-emerald-50 text-emerald-600 border-emerald-200' : 'bg-emerald-950/50 text-emerald-400 border-emerald-900/30')
                          }`}>
                            {msg.role === 'user' ? <User className="w-3.5 h-3.5" /> : <Bot className="w-3.5 h-3.5" />}
                          </div>
                          <div className={`p-3.5 rounded-2xl text-sm leading-relaxed whitespace-pre-wrap ${
                            msg.role === 'user' 
                              ? 'bg-emerald-600 text-white rounded-tr-none shadow-md shadow-emerald-500/10 font-medium' 
                              : (isLight 
                                  ? 'bg-white text-slate-800 border border-slate-200 shadow-sm' 
                                  : 'bg-neutral-900/95 text-neutral-200 border border-neutral-800 rounded-tl-none')
                          }`}>
                            {/* Wrap with span to align with index.css specificity rules */}
                            <span>{msg.content}</span>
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
                        <div className={`shrink-0 p-1.5 rounded-xl border ${
                          isLight ? 'bg-emerald-50 text-emerald-600 border-emerald-200' : 'bg-emerald-950/50 text-emerald-400 border-emerald-950'
                        }`}>
                          <Bot className="w-3.5 h-3.5" />
                        </div>
                        <div className={`p-4 rounded-2xl rounded-tl-none flex items-center gap-2 border shadow-sm ${
                          isLight ? 'bg-white text-slate-700 border-slate-200' : 'bg-neutral-900 text-neutral-400 border-neutral-800'
                        }`}>
                          <Loader2 className="w-4 h-4 animate-spin text-emerald-500" />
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
                                ? 'bg-white hover:bg-slate-100/50 border-slate-150 hover:border-slate-300 text-slate-650' 
                                : 'bg-neutral-900 hover:bg-neutral-800/80 border-neutral-850 hover:border-neutral-700 text-neutral-300'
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
                          ? 'bg-slate-50 border-slate-200 text-slate-900 placeholder-slate-400 focus:border-emerald-500 focus:bg-white' 
                          : 'bg-neutral-900 border-neutral-800 text-white placeholder-neutral-500 focus:border-emerald-500'
                      }`}
                      rows={1}
                    />
                    <button
                      onClick={() => handleSend()}
                      disabled={!input.trim() || isTyping}
                      className={`absolute right-2 p-2 transition-colors rounded-lg ${
                        isLight 
                          ? 'text-emerald-600 hover:text-emerald-700 bg-emerald-50 hover:bg-emerald-100 disabled:bg-transparent disabled:text-slate-300' 
                          : 'text-emerald-400 hover:text-emerald-300 bg-emerald-500/10 hover:bg-emerald-500/20 disabled:bg-transparent disabled:text-neutral-600'
                      }`}
                      title="Send message"
                    >
                      <Send className="w-4 h-4" />
                    </button>
                  </div>
                  <div className={`flex justify-between items-center mt-2 px-1 text-[10px] font-sans select-none ${
                    isLight ? 'text-slate-400' : 'text-neutral-500'
                  }`}>
                    <span>Hold Shift + Enter for new lines</span>
                    <span>Press escape to close</span>
                  </div>
                </div>
              </div>

            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
