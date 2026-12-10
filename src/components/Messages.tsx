import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  MessageSquare, 
  Search, 
  Send, 
  MoreVertical, 
  Phone, 
  Video, 
  User, 
  Clock,
  CheckCheck,
  Filter,
  RefreshCw,
  History,
  ArrowLeft,
  Trash2,
  Sparkles,
  Send as SendIcon,
  Loader2
} from 'lucide-react';

interface Message {
  id: string;
  type: 'inbound' | 'outbound';
  content: string;
  timestamp: string;
  subject?: string;
  campaign?: string;
  launchId?: string;
}

interface Thread {
  id: string; // recipient email
  recipient: string;
  campaign: string;
  launchId?: string;
  status: 'sent' | 'replied';
  messages: Message[];
  lastMessageAt: string;
}

import { SendLog } from '../types';
import { supabase } from '../lib/supabase';

export default function Messages({ fetchWithAuth, logs = [], smtpSettings, theme = 'dark', userEmail = '', userRole = 'admin' }: { fetchWithAuth?: (url: string, options?: RequestInit) => Promise<Response>, logs?: SendLog[], smtpSettings?: any, theme?: 'dark' | 'light', userEmail?: string, userRole?: 'admin' | 'user' }) {
  const [activeThread, setActiveThread] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [threads, setThreads] = useState<Thread[]>([]);
  const [imapData, setImapData] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'new' | 'read'>('new');
  const [replyText, setReplyText] = useState('');
  const [isGeneratingReply, setIsGeneratingReply] = useState(false);
  const [isSendingReply, setIsSendingReply] = useState(false);
  const [showReplyBox, setShowReplyBox] = useState(false);
  const [readState, setReadState] = useState<Record<string, string>>(() => {
    try {
      return JSON.parse(localStorage.getItem('read_thread_states') || '{}');
    } catch {
      return {};
    }
  });

  // Persist read states
  useEffect(() => {
    localStorage.setItem('read_thread_states', JSON.stringify(readState));
  }, [readState]);

  // Mark active thread as read
  useEffect(() => {
    if (activeThread && threads.length > 0) {
      const thread = threads.find(t => t.id === activeThread);
      if (thread && thread.messages.length > 0) {
        const lastMsgId = thread.messages[thread.messages.length - 1].id;
        if (readState[activeThread] !== lastMsgId) {
          setReadState(prev => ({ ...prev, [activeThread]: lastMsgId }));
        }
      }
    }
  }, [activeThread, threads]);

  const isUnread = (thread: Thread) => {
    if (thread.status !== 'replied') return false; // Sent only threads aren't tracked for read/unread in this view
    const lastMsgId = thread.messages[thread.messages.length - 1]?.id;
    return readState[thread.id] !== lastMsgId;
  };

  const fetchMessages = async () => {
    if (!fetchWithAuth) return;
    if (threads.length === 0) setLoading(true);
    setError(null);
    try {
      const res = await fetchWithAuth('/api/messages/poll');
      const data = await res.json();
      if (data.status === 'ok') {
        setImapData(data.threads || []);
      } else {
        setError(data.error);
      }
    } catch (err: any) {
      setError(err.message || 'Failed to fetch messages');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const threadMap: Record<string, Thread> = {};
    const normalizeSubject = (s: string = "") => {
      if (!s) return "no-subject";
      let cleaned = s.toLowerCase();
      const prefixes = /^(?:re|fwd|aw|antw|回复|答复|:\s*)+/i;
      let last = "";
      while (cleaned !== last) {
        last = cleaned;
        cleaned = cleaned.trim().replace(prefixes, '').trim();
      }
      cleaned = cleaned.replace(/\[.*?\]/g, '').trim();
      const fuzzy = cleaned.replace(/[^a-z0-9]/g, '');
      return fuzzy || "no-subject";
    };

    logs.forEach(log => {
      const email = log.recipient.toLowerCase();
      let campaignName = log.campaignName;
      let launchId = log.launchId;
      if (!launchId && campaignName.includes('[LID:')) {
        const match = campaignName.match(/(.*) \[LID:(.*)\]$/);
        if (match) {
          campaignName = match[1];
          launchId = match[2];
        }
      }
      const groupingId = launchId || campaignName;
      const normSubject = normalizeSubject(log.subject);
      const threadKey = `${email}:::${groupingId}:::${normSubject}`;
      if (!threadMap[threadKey]) {
        threadMap[threadKey] = {
          id: threadKey,
          recipient: log.recipient,
          campaign: campaignName,
          launchId: launchId,
          messages: [],
          status: 'sent',
          lastMessageAt: '1970-01-01T00:00:00.000Z'
        };
      }
      threadMap[threadKey].messages.push({
        id: `out_${log.id || log.timestamp}`,
        type: 'outbound' as 'inbound' | 'outbound',
        content: log.id?.startsWith('reply-') ? (log.error || 'Reply sent successfully.') : `Outreach email sent as part of the ${campaignName} campaign.`,
        timestamp: log.timestamp,
        subject: log.subject,
        campaign: campaignName,
        launchId: launchId
      });
      if (new Date(log.timestamp) > new Date(threadMap[threadKey].lastMessageAt)) {
        threadMap[threadKey].lastMessageAt = log.timestamp;
      }
    });

    imapData.forEach((t: any) => {
      const email = (t.recipient || "").toLowerCase();
      const normSubject = normalizeSubject(t.subject);
      const repliedAt = t.repliedAt || new Date().toISOString();
      const potentialKeys = Object.keys(threadMap).filter(key => {
        const [tEmail, , tNormSubject] = key.split(':::');
        return tEmail === email && tNormSubject === normSubject;
      });
      let bestKey = null;
      if (potentialKeys.length > 0) {
        const replyTime = new Date(repliedAt).getTime();
        let minDiff = Infinity;
        potentialKeys.forEach(key => {
          const thread = threadMap[key];
          const lastOutbound = [...thread.messages]
            .reverse()
            .find(m => m.type === 'outbound' && new Date(m.timestamp).getTime() <= replyTime);
          if (lastOutbound) {
            const diff = replyTime - new Date(lastOutbound.timestamp).getTime();
            if (diff >= 0 && diff < minDiff) {
              minDiff = diff;
              bestKey = key;
            }
          }
        });
        if (!bestKey) {
          bestKey = potentialKeys.reduce((prev, curr) => {
            const prevTime = new Date(threadMap[prev].lastMessageAt).getTime();
            const currTime = new Date(threadMap[curr].lastMessageAt).getTime();
            return currTime > prevTime ? curr : prev;
          });
        }
      }
      if (!bestKey) {
        const threadKey = `${email}:::Captured Reply:::${normSubject}`;
        if (!threadMap[threadKey]) {
          threadMap[threadKey] = {
            id: threadKey,
            recipient: t.recipient || "unknown",
            campaign: t.campaign || "Captured Reply",
            launchId: undefined,
            messages: [],
            status: 'replied',
            lastMessageAt: '1970-01-01T00:00:00.000Z'
          };
        }
        bestKey = threadKey;
      }

      if (bestKey) {
        threadMap[bestKey].status = 'replied';
        threadMap[bestKey].messages.push({
          id: `in_${t.id}`,
          type: 'inbound',
          content: t.inbound,
          timestamp: repliedAt,
          subject: t.subject
        });
        if (new Date(repliedAt) > new Date(threadMap[bestKey].lastMessageAt)) {
          threadMap[bestKey].lastMessageAt = repliedAt;
        }
      }
    });

    const finalThreads = Object.values(threadMap)
      .filter(t => t.messages.length > 0)
      .map(t => {
        const uniqueMap = new Map();
        t.messages.forEach(m => {
          if (!uniqueMap.has(m.id)) uniqueMap.set(m.id, m);
        });
        const sortedMessages = Array.from(uniqueMap.values()).sort((a, b) => 
          new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
        );
        t.messages = sortedMessages;
        return t;
      })
      .sort((a, b) => new Date(b.lastMessageAt).getTime() - new Date(a.lastMessageAt).getTime());
    
    setThreads(finalThreads);
  }, [logs, imapData]);

  useEffect(() => {
    fetchMessages();
    const interval = setInterval(fetchMessages, 60000);
    return () => clearInterval(interval);
  }, []); // Re-fetch or re-filter when logs change

  
  const handleGenerateAiReply = async () => {
    if (!currentThread || !fetchWithAuth) return;
    setIsGeneratingReply(true);
    
    try {
      const threadHistory = currentThread.messages.map(m => `${m.type === 'outbound' ? 'Me' : 'Client'}: ${m.content}`).join('\n\n');
      const prompt = `You are a professional outreach agent. Please read the following email thread between me (the sender) and a client. \nBased on the context, draft a natural, professional, and concise reply to the client. The tone should be polite, helpful, and action-oriented. Address their specific questions or concerns. Do not include placeholder text like [Your Name], just write the body of the reply.\n\nThread History:\n${threadHistory}\n\nDraft the reply:`;

      const response = await fetchWithAuth('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          task: 'reply',
          messages: [{ role: 'user', content: prompt }]
        })
      });

      const data = await response.json();
      if (response.ok && data.status === 'ok') {
        let generatedText = data.text;
        generatedText = generatedText.replace(/```(?:\w+)?\s*\n?([\s\S]*?)```/, '$1').trim();
        setReplyText(generatedText);
      }
    } catch (e) {
      console.error('AI Reply error:', e);
    } finally {
      setIsGeneratingReply(false);
    }
  };

  const handleSendReply = async () => {
    if (!currentThread || !fetchWithAuth || !replyText.trim() || !smtpSettings) return;
    setIsSendingReply(true);
    try {
      const lastInbound = [...currentThread.messages].reverse().find(m => m.type === 'inbound');
      const subject = lastInbound?.subject ? (lastInbound.subject.toLowerCase().startsWith('re:') ? lastInbound.subject : `Re: ${lastInbound.subject}`) : 'Re: Outreach from our team';

      const payload = {
        to: currentThread.recipient,
        subject: subject,
        body: replyText,
        smtpPort: smtpSettings.port || 587,
        smtpHost: smtpSettings.host || 'smtp.gmail.com',
        smtpUser: smtpSettings.gmailAddress,
        smtpPass: smtpSettings.appPassword,
        senderName: smtpSettings.senderName || 'CampSec Admin'
      };

      const res = await fetchWithAuth('/api/send-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      
      const data = await res.json();
      if (data.status === "ok" || data.success) {
        
        // Log the reply so it appears in the thread
        
        const newLog = {
          id: 'reply-' + Date.now(),
          recipient: currentThread.recipient,
          subject: subject,
          campaignName: currentThread.launchId ? `${currentThread.campaign} [LID:${currentThread.launchId}]` : currentThread.campaign,
          status: 'success',
          timestamp: new Date().toISOString(),
          error: replyText
        };
        
        // Optimistic update
        setThreads(prev => prev.map(t => {
          if (t.id === currentThread.id) {
            return {
              ...t,
              lastMessageAt: newLog.timestamp,
              messages: [
                ...t.messages,
                {
                  id: newLog.id,
                  type: 'outbound' as 'inbound' | 'outbound',
                  content: replyText,
                  timestamp: newLog.timestamp,
                  subject: newLog.subject,
                  campaign: currentThread.campaign,
                  launchId: currentThread.launchId
                }
              ]
            };
          }
          return t;
        }).sort((a, b) => new Date(b.lastMessageAt).getTime() - new Date(a.lastMessageAt).getTime()));

        try {
          const ownerEmail = (userEmail || smtpSettings?.gmailAddress || '').trim().toLowerCase();
          const logsTable = userRole === 'user' ? 'user_logs' : 'logs';
          const { error: logErr } = await supabase.from(logsTable).insert({
            ...newLog,
            sender: ownerEmail || undefined,
            user_email: ownerEmail || undefined
          });
          if (logErr && userRole !== 'user') {
            await supabase.from('logs').insert(newLog);
          }
        } catch(e) {
          console.error("Failed to insert log", e);
        }

        setReplyText('');
        setShowReplyBox(false);
        // Refresh messages to show the reply
        
      } else {
        setError(data.error || 'Failed to send reply');
      }
    } catch (e) {
      setError(e.message || 'Failed to send reply');
    } finally {
      setIsSendingReply(false);
    }
  };

  const filteredThreads = threads.filter(t => {
    // Only show threads that have been replied to
    if (t.status !== 'replied') return false;

    const lastMsg = t.messages[t.messages.length - 1];
    const matchesSearch = t.recipient?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         lastMsg?.subject?.toLowerCase().includes(searchTerm.toLowerCase());
    
    if (!matchesSearch) return false;

    const unread = isUnread(t);
    if (activeTab === 'new') {
      if (t.id === activeThread) return true;
      return unread;
    }
    return !unread;
  });

  const currentThread = threads.find(t => t.id === activeThread);

  const handleClear = () => {
    if (activeTab === 'new') {
      const newState = { ...readState };
      threads.forEach(t => {
        if (t.messages.length > 0) {
          newState[t.id] = t.messages[t.messages.length - 1].id;
        }
      });
      setReadState(newState);
    } else {
      setReadState({});
    }
  };

  return (
    <div className={`flex flex-col md:flex-row rounded-3xl overflow-hidden h-[calc(100vh-200px)] min-h-[600px] shadow-2xl border ${
      theme === 'light' ? 'bg-white border-slate-200' : 'bg-neutral-950 border-neutral-900'
    }`}>
      {/* Thread List */}
      <div className={`w-full h-full md:h-auto md:w-96 border-b md:border-b-0 md:border-r flex flex-col shrink-0 ${
        theme === 'light' ? 'bg-slate-50/50 border-slate-100' : 'bg-neutral-950/50 border-neutral-900'
      } ${activeThread ? 'hidden md:flex' : 'flex'}`}>
        <div className={`p-4 border-b ${
          theme === 'light' ? 'border-slate-100 bg-white' : 'border-neutral-900 bg-neutral-950'
        }`}>
          <div className="flex items-center justify-between mb-4">
            <h2 className={`text-lg font-black tracking-tight flex items-center gap-2 ${
              theme === 'light' ? 'text-slate-900' : 'text-white'
            }`}>
              <MessageSquare className="w-5 h-5 text-red-500" />
              REPLY TRACKER
            </h2>
            <div className="flex gap-1">
              <button 
                onClick={handleClear}
                className={`p-2 rounded-xl transition-colors ${
                  theme === 'light' ? 'hover:bg-slate-100 text-slate-500 hover:text-red-500' : 'hover:bg-neutral-800 text-neutral-400 hover:text-red-500'
                }`}
                title={activeTab === 'new' ? "Mark all as read" : "Clear read history"}
              >
                {activeTab === 'new' ? <CheckCheck className="w-4 h-4" /> : <Trash2 className="w-4 h-4" />}
              </button>
              <button onClick={fetchMessages} disabled={loading} className={`p-2 rounded-xl transition-colors disabled:opacity-50 ${
                theme === 'light' ? 'hover:bg-slate-100 text-slate-500 hover:text-slate-900' : 'hover:bg-neutral-800 text-neutral-400 hover:text-white'
              }`}>
                <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-red-500' : ''}`} />
              </button>
            </div>
          </div>
          <div className="relative mb-4">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-500" />
            <input
              type="text"
              placeholder="Search recipients..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className={`w-full border rounded-xl py-2 pl-10 pr-4 text-xs focus:outline-none focus:ring-1 focus:ring-red-500/50 ${
                theme === 'light' ? 'bg-slate-50 border-slate-200 text-slate-900' : 'bg-neutral-900 border-neutral-800 text-white'
              }`}
            />
          </div>

          <div className={`flex p-1 rounded-xl border ${
            theme === 'light' ? 'bg-slate-100 border-slate-200' : 'bg-neutral-900/50 border-neutral-800'
          }`}>
            <button 
              onClick={() => setActiveTab('new')}
              className={`flex-1 flex items-center justify-center gap-2 py-2 rounded-lg text-[10px] font-bold tracking-wider transition-all ${
                activeTab === 'new' 
                  ? 'bg-red-600 text-white shadow-lg shadow-red-600/20' 
                  : (theme === 'light' ? 'text-slate-500 hover:text-slate-800' : 'text-neutral-500 hover:text-neutral-300')
              }`}
            >
              NEW
              {threads.some(t => isUnread(t)) && (
                <span className={`w-1.5 h-1.5 rounded-full ${activeTab === 'new' ? 'bg-white' : 'bg-red-500'}`} />
              )}
            </button>
            <button 
              onClick={() => setActiveTab('read')}
              className={`flex-1 py-2 rounded-lg text-[10px] font-bold tracking-wider transition-all ${
                activeTab === 'read' 
                  ? (theme === 'light' ? 'bg-white text-slate-950 shadow' : 'bg-neutral-800 text-white shadow-lg shadow-black/20')
                  : (theme === 'light' ? 'text-slate-500 hover:text-slate-800' : 'text-neutral-500 hover:text-neutral-300')
              }`}
            >
              READ
            </button>
          </div>
        </div>

        <div className="flex-grow overflow-y-auto custom-scrollbar">
          {error && (
            <div className="p-4 text-xs text-red-400 bg-red-400/10 border-b border-red-500/20">
              {error}
            </div>
          )}
          {filteredThreads.length === 0 && !loading && !error ? (
            <div className="p-8 text-center text-neutral-500 text-xs">
              No messages found. Sync your IMAP to fetch.
            </div>
          ) : (
            <AnimatePresence mode="popLayout">
              {filteredThreads.map((thread) => {
                const unread = isUnread(thread);
                return (
                  <motion.button
                    layout
                    key={thread.id}
                    initial={{ opacity: 0, scale: 0.98 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.98, x: -10 }}
                    transition={{ duration: 0.2 }}
                    onClick={() => setActiveThread(thread.id)}
                    className={`w-full p-4 flex flex-col gap-2 transition-all border-b text-left relative group ${
                      theme === 'light'
                        ? (activeThread === thread.id ? 'bg-slate-100/85 border-slate-200 border-r-2 border-r-red-500' : 'hover:bg-slate-50/50 border-slate-100/50')
                        : (activeThread === thread.id ? 'bg-neutral-900 border-neutral-900/50 border-r-2 border-r-red-500' : 'hover:bg-neutral-800/30 border-neutral-900/50')
                    }`}
                  >
                    <div className="flex justify-between items-start">
                      <div className="flex items-center gap-2 overflow-hidden">
                        <span className={`text-xs truncate transition-colors ${
                          unread 
                            ? (theme === 'light' ? 'text-slate-950 font-bold' : 'text-white font-bold') 
                            : (theme === 'light' ? 'text-slate-600 font-medium' : 'text-neutral-400 font-medium')
                        }`}>
                          {thread.recipient}
                        </span>
                        {unread && (
                          <div className="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse shadow-[0_0_8px_rgba(239,68,68,0.5)] shrink-0" />
                        )}
                      </div>
                      <span className={`text-[9px] px-1.5 py-0.5 rounded uppercase font-black tracking-widest ${
                        thread.status === 'replied' ? 'bg-green-500/10 text-green-500' : 'bg-white/10 text-white'
                      }`}>
                        {thread.status}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 overflow-hidden">
                      <div className={`w-1 h-3 rounded-full transition-colors ${unread ? 'bg-red-500 shadow-[0_0_5px_rgba(239,68,68,0.3)]' : 'bg-neutral-800'}`} />
                      <span className={`text-[10px] truncate transition-colors ${
                        unread 
                          ? (theme === 'light' ? 'text-slate-800 font-semibold' : 'text-neutral-200 font-semibold') 
                          : (theme === 'light' ? 'text-slate-500 font-medium' : 'text-neutral-500 font-medium')
                      }`}>
                        {thread.campaign} • {thread.messages[thread.messages.length - 1]?.subject || 'No Subject'}
                      </span>
                    </div>
                  </motion.button>
                );
              })}
            </AnimatePresence>
          )}
        </div>
      </div>

      {/* Thread View */}
      <div className={`flex-grow flex flex-col min-h-0 overflow-y-auto ${theme === 'light' ? 'bg-white' : 'bg-neutral-950'} ${!activeThread ? 'hidden md:flex' : 'flex'}`}>
        <AnimatePresence mode="wait">
          {currentThread ? (
            <motion.div 
              key={currentThread.id}
              initial={{ opacity: 0, x: 12 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -12 }}
              transition={{ duration: 0.22, ease: 'easeOut' }}
              className="flex-grow flex flex-col h-full overflow-hidden"
            >
              {/* Header */}
              <div className={`p-4 md:p-6 border-b flex justify-between items-center shrink-0 ${
                theme === 'light' ? 'border-slate-100 bg-white' : 'border-neutral-900 bg-neutral-950'
              }`}>
                <div className="flex items-center gap-3 min-w-0 pr-2">
                  <button 
                    onClick={() => setActiveThread(null)}
                    className={`md:hidden p-2 rounded-xl transition-colors shrink-0 ${
                      theme === 'light' ? 'bg-slate-100 hover:bg-slate-200 text-slate-600' : 'bg-neutral-900 hover:bg-neutral-800 text-neutral-400'
                    }`}
                  >
                    <ArrowLeft className="w-4 h-4" />
                  </button>
                  <div className="min-w-0">
                    <h3 className={`text-base md:text-lg font-black tracking-tight truncate ${
                      theme === 'light' ? 'text-slate-900' : 'text-white'
                    }`}>{currentThread.recipient}</h3>
                    <p className="text-[10px] md:text-xs text-neutral-500 flex items-center gap-1 md:gap-2 mt-1 truncate">
                      <Clock className="w-3 h-3 shrink-0" />
                      <span className="truncate">Sent via <b>{currentThread.campaign}</b></span>
                    </p>
                  </div>
                </div>
                <div className="flex gap-2 shrink-0">
                  <button className="hidden md:block px-4 py-2 bg-neutral-800 hover:bg-neutral-700 text-white rounded-xl text-xs font-bold transition-all">
                    VIEW LOGS
                  </button>
                  <button 
    onClick={() => setShowReplyBox(prev => !prev)}
    className="px-3 md:px-4 py-2 bg-red-600 hover:bg-red-500 text-white rounded-xl text-[10px] md:text-xs font-black transition-all">
    {showReplyBox ? 'CANCEL REPLY' : 'REPLY NOW'}
  </button>
                </div>
              </div>

              {/* Timeline */}
              <div className="flex-grow overflow-y-auto p-4 md:p-8 space-y-6 custom-scrollbar">
                {currentThread.messages.map((msg, idx) => {
                  const isReply = msg.id.includes('reply-');
                  const isOutbound = msg.type === 'outbound';
                  return (
                    <div key={msg.id} className={`flex flex-col ${isOutbound ? 'items-end' : 'items-start'} w-full`}>
                      <div className={`flex items-center gap-2 mb-2 ${isOutbound ? 'flex-row-reverse' : 'flex-row'}`}>
                        <div className={`p-1.5 rounded-full ${
                          theme === 'light'
                            ? (isOutbound 
                              ? (isReply ? 'bg-blue-100 text-blue-600' : 'bg-red-100 text-red-600') 
                              : 'bg-emerald-100 text-emerald-600')
                            : (isOutbound 
                              ? (isReply ? 'bg-blue-500/10 text-blue-400' : 'bg-red-500/10 text-red-400') 
                              : 'bg-green-500/10 text-green-400')
                        }`}>
                          {isOutbound ? <Send className="w-3 h-3" /> : <MessageSquare className="w-3 h-3" />}
                        </div>
                        <span className="text-[10px] uppercase font-black tracking-widest text-neutral-500">
                          {isOutbound ? (isReply ? 'You Replied' : 'Outreach Sent') : 'Client Replied'}
                        </span>
                        <span className="text-[10px] font-mono text-neutral-500">
                          {new Date(msg.timestamp).toLocaleString([], { dateStyle: 'short', timeStyle: 'short', hour12: true })}
                        </span>
                      </div>
                      
                      <div className={`${
                        theme === 'light'
                          ? (isOutbound
                            ? (isReply
                              ? 'bg-white border border-slate-200 border-l-4 border-l-blue-600 shadow-sm rounded-2xl rounded-tr-sm'
                              : 'bg-white border border-slate-200 border-l-4 border-l-red-500 shadow-sm rounded-2xl rounded-tr-sm')
                            : 'bg-white border border-slate-200 border-l-4 border-l-emerald-600 shadow-sm rounded-2xl rounded-tl-sm')
                          : (isOutbound 
                            ? (isReply 
                              ? 'bg-blue-950/20 border-l-4 border-l-blue-500 shadow-xl shadow-blue-950/10 rounded-2xl rounded-tr-sm' 
                              : 'bg-red-950/20 border-l-4 border-l-red-500/80 shadow-xl shadow-red-950/10 rounded-2xl rounded-tr-sm')
                            : 'bg-green-950/20 border-l-4 border-l-green-500 shadow-xl shadow-green-950/10 rounded-2xl rounded-tl-sm')
                      } p-4 md:p-5 max-w-[85%] break-words min-w-0`}>
                        {msg.subject && (
                          <h4 className={`text-[11px] font-bold mb-2 truncate ${
                            theme === 'light'
                              ? (isOutbound ? (isReply ? 'text-blue-600' : 'text-red-600') : 'text-emerald-600')
                              : (isOutbound ? (isReply ? 'text-blue-300' : 'text-red-300') : 'text-green-300')
                          }`}>
                            Subject: {msg.subject}
                          </h4>
                        )}
                        <p className={`text-[12px] md:text-sm leading-relaxed whitespace-pre-wrap w-full ${
                          theme === 'light'
                            ? 'text-slate-900'
                            : (isOutbound ? (isReply ? 'text-blue-50 font-medium' : 'text-red-50/90') : 'text-green-50 font-medium')
                        }`}>
                          {msg.content}
                        </p>
                        
                        {!isOutbound && (
                          <div className="mt-3 pt-3 border-t border-black/10 flex items-center justify-between">
                            <div className="flex items-center gap-1.5">
                              <CheckCheck className={`w-3 h-3 ${theme === 'light' ? 'text-emerald-600' : 'text-green-400'}`} />
                              <span className={`text-[9px] uppercase font-black truncate ${theme === 'light' ? 'text-emerald-600' : 'text-green-400'}`}>Captured via IMAP</span>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
              {/* Reply Box */}
              <AnimatePresence>
                {showReplyBox && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    className={`p-4 shrink-0 overflow-hidden border-t ${
                      theme === 'light' ? 'border-slate-150 bg-slate-50' : 'border-neutral-900 bg-neutral-950'
                    }`}
                  >
                    <div className={`rounded-2xl p-4 flex flex-col gap-4 border ${
                      theme === 'light' ? 'bg-white border-slate-200' : 'bg-neutral-900 border-neutral-800'
                    }`}>
                      <div className="flex items-center justify-between">
                        <h4 className={`text-sm font-bold flex items-center gap-2 ${
                          theme === 'light' ? 'text-slate-800' : 'text-white'
                        }`}>
                          <SendIcon className="w-4 h-4 text-neutral-400" /> Reply to {currentThread.recipient}
                        </h4>
                        <button
                          onClick={handleGenerateAiReply}
                          disabled={isGeneratingReply}
                          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all disabled:opacity-50 ${
                            theme === 'light' ? 'bg-slate-100 hover:bg-slate-200 text-slate-700' : 'bg-neutral-800 hover:bg-neutral-700 text-white'
                          }`}
                        >
                          {isGeneratingReply ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5 text-blue-400" />}
                          AI DRAFT
                        </button>
                      </div>
                      <textarea
                        value={replyText}
                        onChange={(e) => setReplyText(e.target.value)}
                        placeholder="Type your reply here..."
                        className={`w-full h-32 rounded-xl p-3 text-sm focus:outline-none focus:border-red-500/50 resize-none custom-scrollbar border ${
                          theme === 'light' ? 'bg-slate-50 border-slate-200 text-slate-900' : 'bg-neutral-950 border-neutral-800 text-white'
                        }`}
                      />
                      <div className="flex justify-between items-center">
                        {!smtpSettings ? (
                          <p className="text-xs text-red-400">Please configure SMTP settings first.</p>
                        ) : (
                          <p className="text-xs text-neutral-500">Sending from {smtpSettings.gmailAddress}</p>
                        )}
                        <button
                          onClick={handleSendReply}
                          disabled={isSendingReply || !replyText.trim() || !smtpSettings}
                          className="flex items-center gap-2 px-6 py-2 bg-red-600 hover:bg-red-500 disabled:bg-red-600/50 text-white rounded-xl text-xs font-black transition-all disabled:opacity-50"
                        >
                          {isSendingReply ? <Loader2 className="w-4 h-4 animate-spin" /> : <SendIcon className="w-4 h-4" />}
                          SEND REPLY
                        </button>
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>

          ) : (
            <motion.div 
              key="empty-thread"
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.15 }}
              className="flex-grow flex flex-col items-center justify-center text-center p-12"
            >
              <div className={`w-20 h-20 rounded-3xl flex items-center justify-center mb-6 border ${
                theme === 'light' ? 'bg-slate-50 border-slate-200' : 'bg-neutral-900 border-neutral-800'
              }`}>
                <History className="w-8 h-8 text-neutral-500" />
              </div>
              <h3 className={`text-xl font-black tracking-tight ${theme === 'light' ? 'text-slate-900' : 'text-white'}`}>Select a thread</h3>
              <p className="text-neutral-500 text-sm max-w-xs mt-2">Track real-time responses to your automated outreach campaigns.</p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
