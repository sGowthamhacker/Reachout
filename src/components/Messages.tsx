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
  ArrowLeft
} from 'lucide-react';

interface Thread {
  id: string;
  recipient: string;
  campaign: string;
  sentAt: string;
  repliedAt: string | null;
  subject: string;
  outbound: string;
  inbound: string | null;
  status: 'sent' | 'replied';
}

import { SendLog } from '../types';

export default function Messages({ fetchWithAuth, logs = [] }: { fetchWithAuth?: (url: string, options?: RequestInit) => Promise<Response>, logs?: SendLog[] }) {
  const [activeThread, setActiveThread] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [threads, setThreads] = useState<Thread[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchMessages = async () => {
    if (!fetchWithAuth) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetchWithAuth('/api/messages/poll');
      const data = await res.json();
      if (data.status === 'ok') {
        // Filter out emails that aren't in our send logs (i.e. we didn't contact them)
        const knownRecipients = new Set(logs.map(log => log.recipient.toLowerCase()));
        const filteredByLogs = data.threads.filter((t: Thread) => knownRecipients.has(t.recipient.toLowerCase()));
        
        // Find matching sent data
        const enrichedThreads = filteredByLogs.map((t: Thread) => {
          const matchingLog = logs.find(l => l.recipient.toLowerCase() === t.recipient.toLowerCase());
          if (matchingLog) {
            return {
              ...t,
              campaign: matchingLog.campaignName,
              sentAt: new Date(matchingLog.timestamp).toLocaleString([], { dateStyle: 'short', timeStyle: 'short', hour12: true }),
              subject: t.subject || matchingLog.subject,
              outbound: `Outreach email sent as part of the ${matchingLog.campaignName} campaign.`
            };
          }
          return t;
        });

        setThreads(enrichedThreads);
        if (enrichedThreads.length > 0 && !activeThread && window.innerWidth >= 768) {
            setActiveThread(enrichedThreads[0].id);
        }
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
    fetchMessages();
  }, [logs.length]); // Re-fetch or re-filter when logs change

  const filteredThreads = threads.filter(t => 
    t.recipient?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    t.subject?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const currentThread = threads.find(t => t.id === activeThread);

  return (
    <div className="flex flex-col md:flex-row bg-neutral-950 border border-neutral-900 rounded-3xl overflow-hidden h-[calc(100vh-200px)] min-h-[600px] shadow-2xl">
      {/* Thread List */}
      <div className={`w-full h-full md:h-auto md:w-96 border-b md:border-b-0 md:border-r border-neutral-900 flex flex-col bg-neutral-950/50 shrink-0 ${activeThread ? 'hidden md:flex' : 'flex'}`}>
        <div className="p-4 border-b border-neutral-900 bg-neutral-950">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-black text-white tracking-tight flex items-center gap-2">
              <MessageSquare className="w-5 h-5 text-red-500" />
              REPLY TRACKER
            </h2>
            <button onClick={fetchMessages} disabled={loading} className="p-2 hover:bg-neutral-800 rounded-xl text-neutral-400 hover:text-white transition-colors disabled:opacity-50">
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-red-500' : ''}`} />
            </button>
          </div>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-500" />
            <input
              type="text"
              placeholder="Search recipients..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full bg-neutral-900 border border-neutral-800 rounded-xl py-2 pl-10 pr-4 text-xs text-white focus:outline-none focus:ring-1 focus:ring-red-500/50"
            />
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
            filteredThreads.map((thread) => (
              <motion.button
                key={thread.id}
                initial={{ opacity: 0, y: 5 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.2 }}
                onClick={() => setActiveThread(thread.id)}
                className={`w-full p-4 flex flex-col gap-2 transition-all border-b border-neutral-900/50 text-left ${
                  activeThread === thread.id ? 'bg-neutral-900/50 border-r-2 border-r-red-500' : 'hover:bg-neutral-900/30'
                }`}
              >
                <div className="flex justify-between items-start">
                  <span className="text-xs font-bold text-white truncate max-w-[180px]">{thread.recipient}</span>
                  <span className={`text-[9px] px-1.5 py-0.5 rounded uppercase font-black tracking-widest ${
                    thread.status === 'replied' ? 'bg-green-500/10 text-green-500' : 'bg-blue-500/10 text-blue-500'
                  }`}>
                    {thread.status}
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <div className="w-1 h-3 bg-red-500/50 rounded-full" />
                  <span className="text-[10px] text-neutral-400 truncate">{thread.campaign}</span>
                </div>
              </motion.button>
            ))
          )}
        </div>
      </div>

      {/* Thread View */}
      <div className={`flex-grow flex flex-col bg-neutral-950 min-h-0 ${!activeThread ? 'hidden md:flex' : 'flex'}`}>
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
              <div className="p-4 md:p-6 border-b border-neutral-900 flex justify-between items-center bg-neutral-950 shrink-0">
                <div className="flex items-center gap-3 min-w-0 pr-2">
                  <button 
                    onClick={() => setActiveThread(null)}
                    className="md:hidden p-2 bg-neutral-900 hover:bg-neutral-800 rounded-xl text-neutral-400 transition-colors shrink-0"
                  >
                    <ArrowLeft className="w-4 h-4" />
                  </button>
                  <div className="min-w-0">
                    <h3 className="text-base md:text-lg font-black text-white tracking-tight truncate">{currentThread.recipient}</h3>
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
                  <button className="px-3 md:px-4 py-2 bg-red-600 hover:bg-red-500 text-white rounded-xl text-[10px] md:text-xs font-black transition-all">
                    REPLY NOW
                  </button>
                </div>
              </div>

              {/* Timeline */}
              <div className="flex-grow overflow-y-auto p-4 md:p-8 space-y-8 md:space-y-12 custom-scrollbar">
                {/* Sent Section */}
                <div className="relative pl-6 md:pl-8">
                  <div className="absolute left-0 top-0 bottom-0 w-px bg-neutral-800" />
                  <div className="absolute left-[-4px] top-1 w-2 h-2 rounded-full bg-blue-500 shadow-[0_0_8px_rgba(59,130,246,0.5)]" />
                  
                  <div className="flex items-center gap-3 mb-3">
                    <div className="bg-blue-500/10 text-blue-500 p-1.5 rounded-lg">
                      <Send className="w-4 h-4" />
                    </div>
                    <span className="text-[10px] uppercase font-black tracking-widest text-neutral-500">Outreach Sent</span>
                    <span className="text-[10px] font-mono text-neutral-700">{currentThread.sentAt}</span>
                  </div>
                  
                  <div className="bg-neutral-900/50 border border-neutral-800 rounded-2xl p-4 md:p-5 max-w-full md:max-w-2xl break-words overflow-hidden">
                    <h4 className="text-[11px] md:text-xs font-bold text-neutral-300 mb-2 truncate">Subject: {currentThread.subject}</h4>
                    <p className="text-[11px] md:text-sm text-neutral-500 whitespace-pre-wrap leading-relaxed max-h-48 overflow-y-auto custom-scrollbar pr-2">{currentThread.outbound}</p>
                  </div>
                </div>

                {/* Inbound Reply */}
                {currentThread.inbound ? (
                  <div className="relative pl-6 md:pl-8">
                    <div className="absolute left-0 top-0 bottom-[-40px] w-px bg-neutral-800" />
                    <div className="absolute left-[-4px] top-1 w-2 h-2 rounded-full bg-green-500 shadow-[0_0_8px_rgba(34,197,94,0.5)]" />
                    
                    <div className="flex items-center gap-3 mb-3">
                      <div className="bg-green-500/10 text-green-500 p-1.5 rounded-lg">
                        <MessageSquare className="w-4 h-4" />
                      </div>
                      <span className="text-[10px] uppercase font-black tracking-widest text-neutral-500">Contact Replied</span>
                      <span className="text-[10px] font-mono text-neutral-700">{currentThread.repliedAt}</span>
                    </div>
                    
                    <div className="bg-white/5 border-l-4 border-l-green-500 rounded-r-2xl rounded-bl-2xl p-4 md:p-6 max-w-full md:max-w-2xl shadow-xl shadow-green-950/10 break-words overflow-hidden">
                      <p className="text-[11px] md:text-sm text-white leading-relaxed font-medium whitespace-pre-wrap max-h-96 overflow-y-auto custom-scrollbar pr-2">{currentThread.inbound}</p>
                      <div className="mt-4 pt-4 border-t border-white/5 flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <CheckCheck className="w-4 h-4 text-green-500" />
                          <span className="text-[10px] text-green-500 uppercase font-black truncate">Captured via SMTP</span>
                        </div>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="relative pl-6 md:pl-8 pb-8">
                    <div className="absolute left-0 top-0 bottom-0 w-px bg-dashed border-l border-neutral-800" />
                    <div className="flex flex-col items-center justify-center p-8 md:p-12 bg-neutral-900/20 border border-dashed border-neutral-800 rounded-3xl max-w-full md:max-w-2xl text-center">
                      <Clock className="w-8 h-8 text-neutral-800 mb-3" />
                      <span className="text-xs md:text-sm font-bold text-neutral-700">WAITING FOR RESPONSE</span>
                      <p className="text-[9px] md:text-[10px] text-neutral-600 mt-1 uppercase tracking-widest">No reply detected in system logs yet</p>
                    </div>
                  </div>
                )}
              </div>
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
              <div className="w-20 h-20 bg-neutral-900 border border-neutral-800 rounded-3xl flex items-center justify-center mb-6">
                <History className="w-8 h-8 text-neutral-700" />
              </div>
              <h3 className="text-xl font-black text-white tracking-tight">Select a thread</h3>
              <p className="text-neutral-500 text-sm max-w-xs mt-2">Track real-time responses to your automated outreach campaigns.</p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
