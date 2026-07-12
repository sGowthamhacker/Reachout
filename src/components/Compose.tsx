/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { 
  Send, 
  Save, 
  FileCode, 
  Plus, 
  X, 
  Trash2,
  Edit3,
  AlertCircle, 
  CheckCircle2, 
  FileText, 
  Loader2, 
  Play, 
  Pause,
  ArrowRight,
  Sparkles,
  Wand2,
  Eye,
  Bold,
  Italic,
  Underline,
  Link2,
  CalendarClock,
  Clock,
  Calendar
} from 'lucide-react';

import { EmailTemplate, Campaign, CampaignTag, SendLog, SMTPSettings } from '../types';
import { motion, AnimatePresence } from 'motion/react';
import DatePicker from 'react-datepicker';
import 'react-datepicker/dist/react-datepicker.css';

interface ComposeProps {
  templates: EmailTemplate[];
  onSaveCampaign: (campaign: Campaign) => void;
  onAddSendLogs: (logs: SendLog[]) => void;
  onUpdateCampaignProgress: (campaignId: string, sentCount: number, status: 'sending' | 'completed' | 'paused') => void;
  senderName: string;
  smtpSettings?: SMTPSettings;
  addToast: (message: string, type: 'success' | 'error') => void;
  fetchWithAuth?: (url: string, options?: RequestInit) => Promise<Response>;
  campaignTags: string[];
  onAddTag: (name: string) => Promise<void>;
  onDeleteTag: (tag: string) => Promise<void>;
  onRenameTag: (oldName: string, newName: string) => Promise<void>;
  showConfirm: (options: {
    title: string;
    message: string;
    onConfirm: () => void;
    confirmText?: string;
    variant?: 'danger' | 'warning' | 'info';
  }) => void;
  prefillEmails?: string[];
  onClearPrefill?: () => void;
}

export default function Compose({ 
  templates, 
  onSaveCampaign, 
  onAddSendLogs, 
  onUpdateCampaignProgress,
  senderName,
  smtpSettings,
  addToast,
  fetchWithAuth = fetch,
  campaignTags,
  onAddTag,
  onDeleteTag,
  onRenameTag,
  showConfirm,
  prefillEmails,
  onClearPrefill
}: ComposeProps) {
  // Initial states from localStorage
  const initFromStorage = <T,>(key: string, defaultVal: T): T => {
    if (typeof window === 'undefined') return defaultVal;
    try {
      const item = localStorage.getItem(`composeState_${key}`);
      return item ? JSON.parse(item) : defaultVal;
    } catch {
      return defaultVal;
    }
  };

  // Input fields
  const [campaignName, setCampaignName] = useState(() => initFromStorage('campaignName', ''));
  const [subject, setSubject] = useState(() => initFromStorage('subject', ''));
  const [body, setBody] = useState(() => initFromStorage('body', ''));
  const [scheduledDate, setScheduledDate] = useState(() => initFromStorage('scheduledDate', ''));
  const [selectedTag, setSelectedTag] = useState<CampaignTag>(campaignTags[0] || '');
  const [selectedTemplateId, setSelectedTemplateId] = useState(() => initFromStorage('selectedTemplateId', ''));

  // Separate Date & Time picker state and references
  const [isTimePickerOpen, setIsTimePickerOpen] = useState(false);
  const [isDatePickerOpen, setIsDatePickerOpen] = useState(false);
  
  const hourScrollRef = useRef<HTMLDivElement>(null);
  const minuteScrollRef = useRef<HTMLDivElement>(null);
  const secondScrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (isTimePickerOpen) {
      setTimeout(() => {
        const activeHour = hourScrollRef.current?.querySelector('[data-selected="true"]');
        activeHour?.scrollIntoView({ block: 'center', behavior: 'auto' });

        const activeMin = minuteScrollRef.current?.querySelector('[data-selected="true"]');
        activeMin?.scrollIntoView({ block: 'center', behavior: 'auto' });

        const activeSec = secondScrollRef.current?.querySelector('[data-selected="true"]');
        activeSec?.scrollIntoView({ block: 'center', behavior: 'auto' });
      }, 80);
    }
  }, [isTimePickerOpen]);

  const [viewMonth, setViewMonth] = useState(() => {
    const d = scheduledDate ? new Date(scheduledDate) : new Date();
    return d.getMonth();
  });
  const [viewYear, setViewYear] = useState(() => {
    const d = scheduledDate ? new Date(scheduledDate) : new Date();
    return d.getFullYear();
  });

  const monthsList = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];
  
  const currentYear = new Date().getFullYear();
  const yearsList = Array.from({ length: 15 }, (_, i) => currentYear + i);

  const getDaysInMonth = (year: number, month: number) => new Date(year, month + 1, 0).getDate();
  const getFirstDayOfMonth = (year: number, month: number) => new Date(year, month, 1).getDay();

  // Generate calendar cells for viewMonth & viewYear
  const prevMonthIndex = viewMonth === 0 ? 11 : viewMonth - 1;
  const prevYear = viewMonth === 0 ? viewYear - 1 : viewYear;
  const daysInPrevMonth = getDaysInMonth(prevYear, prevMonthIndex);
  const firstDayOfWeek = getFirstDayOfMonth(viewYear, viewMonth);
  const daysInCurrentMonth = getDaysInMonth(viewYear, viewMonth);

  const calendarCells = [];
  // Trailing days from previous month
  for (let i = firstDayOfWeek - 1; i >= 0; i--) {
    calendarCells.push({
      day: daysInPrevMonth - i,
      month: prevMonthIndex,
      year: prevYear,
      isCurrentMonth: false,
    });
  }
  // Days of current month
  for (let i = 1; i <= daysInCurrentMonth; i++) {
    calendarCells.push({
      day: i,
      month: viewMonth,
      year: viewYear,
      isCurrentMonth: true,
    });
  }
  // Leading days of next month to fill to 42 cells
  const nextMonthIndex = viewMonth === 11 ? 0 : viewMonth + 1;
  const nextYear = viewMonth === 11 ? viewYear + 1 : viewYear;
  const remainingCells = 42 - calendarCells.length;
  for (let i = 1; i <= remainingCells; i++) {
    calendarCells.push({
      day: i,
      month: nextMonthIndex,
      year: nextYear,
      isCurrentMonth: false,
    });
  }

  const selectToday = () => {
    const today = new Date();
    handleDateSelect(today);
    setViewMonth(today.getMonth());
    setViewYear(today.getFullYear());
  };
  
  const selectTomorrow = () => {
    const tmw = new Date();
    tmw.setDate(tmw.getDate() + 1);
    handleDateSelect(tmw);
    setViewMonth(tmw.getMonth());
    setViewYear(tmw.getFullYear());
  };

  const getHours12 = (hours24: number) => {
    const h = hours24 % 12;
    return h === 0 ? 12 : h;
  };

  const getHours24 = (hours12: number, ampm: 'AM' | 'PM') => {
    let h = hours12 % 12;
    if (ampm === 'PM') h += 12;
    return h;
  };

  const handleDateSelect = (date: Date | null) => {
    if (!date) {
      setScheduledDate('');
      return;
    }
    const currentVal = scheduledDate ? new Date(scheduledDate) : new Date();
    const updated = new Date(
      date.getFullYear(),
      date.getMonth(),
      date.getDate(),
      currentVal.getHours(),
      currentVal.getMinutes(),
      currentVal.getSeconds()
    );
    setScheduledDate(updated.toISOString());
  };

  const handleTimeChange = (type: 'hour' | 'minute' | 'second' | 'ampm', value: number | string) => {
    const currentVal = scheduledDate ? new Date(scheduledDate) : new Date();
    let h24 = currentVal.getHours();
    let min = currentVal.getMinutes();
    let sec = currentVal.getSeconds();
    
    if (type === 'hour') {
      const isPM = h24 >= 12;
      h24 = getHours24(Number(value), isPM ? 'PM' : 'AM');
    } else if (type === 'minute') {
      min = Number(value);
    } else if (type === 'second') {
      sec = Number(value);
    } else if (type === 'ampm') {
      const h12 = getHours12(h24);
      h24 = getHours24(h12, value as 'AM' | 'PM');
    }
    
    const updated = new Date(
      currentVal.getFullYear(),
      currentVal.getMonth(),
      currentVal.getDate(),
      h24,
      min,
      sec
    );
    setScheduledDate(updated.toISOString());
  };

  // Sync to local storage
  useEffect(() => {
    localStorage.setItem('composeState_campaignName', JSON.stringify(campaignName));
    localStorage.setItem('composeState_subject', JSON.stringify(subject));
    localStorage.setItem('composeState_body', JSON.stringify(body));
    localStorage.setItem('composeState_scheduledDate', JSON.stringify(scheduledDate));
    localStorage.setItem('composeState_selectedTemplateId', JSON.stringify(selectedTemplateId));
  }, [campaignName, subject, body, scheduledDate, selectedTemplateId]);

  // Sync selectedTag when the tag list changes externally (like a reset or wipe)
  useEffect(() => {
    if (campaignTags.length > 0) {
      if (!selectedTag || !campaignTags.includes(selectedTag)) {
        setSelectedTag(campaignTags[0]);
      }
    } else {
      setSelectedTag('');
    }
  }, [campaignTags]);

  useEffect(() => {
    if (prefillEmails && prefillEmails.length > 0) {
      setRecipients(prev => {
        const next = [...prev];
        prefillEmails.forEach(email => {
          if (!next.includes(email)) {
            next.push(email);
          }
        });
        return next;
      });
      onClearPrefill?.();
    }
  }, [prefillEmails, onClearPrefill]);

  const [isHumanizing, setIsHumanizing] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [showManageTags, setShowManageTags] = useState(false);
  const [newTagInput, setNewTagInput] = useState('');
  const [editingTagIndex, setEditingTagIndex] = useState<number | null>(null);
  const [editTagValue, setEditTagValue] = useState('');

  const handleAddTagLocal = async () => {
    const trimmed = newTagInput.trim();
    if (!trimmed) {
      addToast('Tag label cannot be empty.', 'error');
      return;
    }
    await onAddTag(trimmed);
    if (!selectedTag) setSelectedTag(trimmed);
    setNewTagInput('');
  };

  const handleSaveTagRenameLocal = async () => {
    const trimmed = editTagValue.trim();
    if (!trimmed) {
      addToast('Tag label cannot be empty.', 'error');
      return;
    }

    if (editingTagIndex !== null) {
      const oldTag = campaignTags[editingTagIndex];
      // Check if rename target exists already
      if (campaignTags.includes(trimmed) && trimmed !== oldTag) {
        addToast('This tag already exists.', 'error');
        return;
      }

      await onRenameTag(oldTag, trimmed);
      if (selectedTag === oldTag) setSelectedTag(trimmed);
      setEditingTagIndex(null);
    }
  };

  const handleDeleteTagLocal = async (e: React.MouseEvent, tag: string) => {
    e.preventDefault();
    e.stopPropagation();
    showConfirm({
      title: 'Remove Outreach Set',
      message: `Permanently delete the outreach set "${tag}"? Campaigns using this set will be unlinked.`,
      confirmText: 'Delete Set',
      onConfirm: async () => {
        await onDeleteTag(tag);
      }
    });
  };

  const handleHumanize = async () => {
    if (!body.trim()) {
      addToast('Please enter some text to humanize.', 'error');
      return;
    }
    
    setIsHumanizing(true);
    try {
      const res = await fetchWithAuth('/api/ai/humanize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: body })
      });
      const data = await res.json();
      if (data.status === 'ok') {
        setBody(data.humanized);
        addToast('Email body humanized via AI.', 'success');
      } else {
        // Detailed error reporting
        const errorMsg = data.error || 'Failed to humanize text.';
        addToast(errorMsg, 'error');
        if (errorMsg.includes('API Key not configured')) {
          console.warn('Tip: Add OPENROUTER_API_KEY to your .env to enable AI humanization.');
        }
      }
    } catch (err) {
      console.error('AI Error:', err);
      addToast('Network error during AI request.', 'error');
    } finally {
      setIsHumanizing(false);
    }
  };
  
  // Recipient input state
  const [recipientInput, setRecipientInput] = useState('');
  const [recipients, setRecipients] = useState<string[]>(() => initFromStorage('recipients', []));
  const [recipientError, setRecipientError] = useState('');

  useEffect(() => {
    localStorage.setItem('composeState_recipients', JSON.stringify(recipients));
  }, [recipients]);

  // Draft saved state feedback
  const [isDraftSaving, setIsDraftSaving] = useState(false);
  const [showDraftFeedback, setShowDraftFeedback] = useState(false);

  // Active Sending state
  const [isSendingActive, setIsSendingActive] = useState(false);
  const [simulationIndex, setSimulationIndex] = useState(0);
  const [simulationLogs, setSimulationLogs] = useState<SendLog[]>([]);
  const [simulationCampaignId, setSimulationCampaignId] = useState('');
  const [simulationFinished, setSimulationFinished] = useState(false);
  const isProcessingRef = useRef<number | null>(null);

  // Template loader implementation
  const handleTemplateChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const templateId = e.target.value;
    setSelectedTemplateId(templateId);
    
    if (templateId === 'custom') {
      setSubject('');
      setBody('');
      return;
    }

    const t = templates.find(item => item.id === templateId);
    if (t) {
      setSubject(t.subject.replace('{name}', 'Lead'));
      setBody(t.body.replace('{sender_name}', senderName));
    }
  };

  // Recipient Add logic
  const validateEmail = (email: string) => {
    const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return re.test(email.trim());
  };

  const processEmailInput = (inputVal: string) => {
    // splits by comma, spaces, semi-colons or newlines
    const rawEmails = inputVal.split(/[\s,;\n]+/);
    const validEmails: string[] = [];
    let hasInvalid = false;

    rawEmails.forEach(raw => {
      const trimmed = raw.trim();
      if (!trimmed) return;
      if (validateEmail(trimmed)) {
        if (!recipients.includes(trimmed)) {
          validEmails.push(trimmed);
        }
      } else {
        hasInvalid = true;
      }
    });

    if (validEmails.length > 0) {
      setRecipients(prev => [...prev, ...validEmails]);
      setRecipientError('');
    }

    if (hasInvalid) {
      setRecipientError('Some email addresses were skipped due to invalid formatting.');
    } else {
      setRecipientError('');
    }
  };

  const handleRecipientKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      if (recipientInput.trim()) {
        processEmailInput(recipientInput);
        setRecipientInput('');
      }
    }
  };

  const removeRecipient = (index: number) => {
    setRecipients(prev => prev.filter((_, i) => i !== index));
  };

  const handleBulkPaste = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    e.preventDefault();
    const pastedText = e.clipboardData.getData('text');
    processEmailInput(pastedText);
  };

  // Character Count
  const charCount = body.length;
  const wordCount = body.trim() === '' ? 0 : body.trim().split(/\s+/).length;

  // Save Draft Campaign to localStorage
  const handleSaveDraft = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (isDraftSaving) return;
    if (!campaignName.trim()) {
      addToast('Please provide a Campaign Name before saving draft.', 'error');
      return;
    }

    setIsDraftSaving(true);
    const newCampaign: Campaign = {
      id: `camp-${Date.now()}`,
      name: campaignName.trim(),
      subject: subject.trim() || '(No Subject)',
      templateId: selectedTemplateId || 'custom',
      status: 'draft',
      recipients: recipients,
      tag: selectedTag,
      openRate: 0,
      clickRate: 0,
      sentCount: 0,
      totalRecipients: recipients.length,
      timestamp: new Date().toISOString(),
      scheduledAt: scheduledDate || undefined,
    };

    setTimeout(() => {
      onSaveCampaign(newCampaign);
      setIsDraftSaving(false);
      setShowDraftFeedback(true);
      setTimeout(() => setShowDraftFeedback(false), 3000);
    }, 600);
  };

  // Send Campaign Out / Trigger Sequential Simulation
  const handleStartSend = (e: React.FormEvent) => {
    e.preventDefault();
    
    if (isSendingActive) return;
    
    if (!campaignName.trim()) {
      addToast('Please specify a Campaign Name.', 'error');
      return;
    }
    if (recipients.length === 0) {
      addToast('Please add at least one recipient email before sending.', 'error');
      setRecipientError('Please add at least one recipient email.');
      return;
    }
    if (!subject.trim()) {
      addToast('Your email needs a Subject line.', 'error');
      return;
    }
    if (!body.trim()) {
      addToast('The email body is empty.', 'error');
      return;
    }

    // Prepare campaign object
    const campaignId = `camp-${Date.now()}`;
    const newCampaign: Campaign = {
      id: campaignId,
      name: campaignName.trim(),
      subject: subject.trim(),
      templateId: selectedTemplateId || 'custom',
      status: scheduledDate ? 'draft' : 'sending',
      recipients: recipients,
      tag: selectedTag,
      openRate: 0,
      clickRate: 0,
      sentCount: 0,
      totalRecipients: recipients.length,
      timestamp: new Date().toISOString(),
      scheduledAt: scheduledDate || undefined,
    };

    onSaveCampaign(newCampaign);
    addToast(scheduledDate ? 'Campaign scheduled successfully' : 'Campaign sending started', 'success');

    if (scheduledDate) {
      handleComposeReset();
      return;
    }

    // Initialize Simulator States
    setSimulationCampaignId(campaignId);
    setSimulationIndex(0);
    setSimulationLogs([]);
    setSimulationFinished(false);
    setIsSendingActive(true);
  };

  // Run sending sequentially via Server
  useEffect(() => {
    if (!isSendingActive || simulationFinished) {
      isProcessingRef.current = null;
      return;
    }

    if (simulationIndex >= recipients.length) {
      if (!simulationFinished) {
        addToast('All campaign emails dispatched.', 'success');
      }
      setSimulationFinished(true);
      onUpdateCampaignProgress(simulationCampaignId, recipients.length, 'completed');
      return;
    }

    if (isProcessingRef.current === simulationIndex) return;
    isProcessingRef.current = simulationIndex;

    const currentRecipient = recipients[simulationIndex];
    let isMounted = true;

    const processSend = async () => {
      let isSuccess = false;
      let errorMsg: string | undefined;

      try {
        const payload = {
          to: currentRecipient,
          subject: subject,
          body: body.replace('{name}', currentRecipient.split('@')[0]), // simple replacement for testing
          smtpPort: smtpSettings?.port || 587,
          smtpHost: smtpSettings?.host || 'smtp.gmail.com',
          smtpUser: smtpSettings?.gmailAddress,
          smtpPass: smtpSettings?.appPassword,
          senderName: smtpSettings?.senderName
        };

        const res = await fetchWithAuth('/api/send-email', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });

        const data = await res.json();
        
        if (res.ok && data.status === 'ok') {
          isSuccess = true;
        } else {
          isSuccess = false;
          errorMsg = data.error || 'SMTP Error';
        }
      } catch (err: any) {
        isSuccess = false;
        errorMsg = err.message || 'Network error';
      }

      if (!isMounted) return;

      const singleLog: SendLog = {
        id: `log-${Date.now()}-${simulationIndex}`,
        recipient: currentRecipient,
        subject: subject,
        campaignName: campaignName,
        status: isSuccess ? 'success' : 'failed',
        error: errorMsg,
        timestamp: new Date().toISOString()
      };

      // Append to the local progress state
      setSimulationLogs(prev => [singleLog, ...prev]);
      
      // Save logs immediately globally
      onAddSendLogs([singleLog]);

      // Update progressive metrics
      const nextIndex = simulationIndex + 1;
      setSimulationIndex(nextIndex);
      
      // Update global campaign status tracking
      onUpdateCampaignProgress(
        simulationCampaignId, 
        nextIndex, 
        nextIndex >= recipients.length ? 'completed' : 'sending'
      );
    };

    processSend();

    return () => { isMounted = false; };

  }, [isSendingActive, simulationIndex, recipients, simulationFinished, simulationCampaignId, subject, body, smtpSettings]);

  // Clean simulation form and reset
  const handleComposeReset = () => {
    setCampaignName('');
    setSubject('');
    setBody('');
    setScheduledDate('');
    setRecipients([]);
    setSelectedTemplateId('');
    setSimulationLogs([]);
    setIsSendingActive(false);
    setSimulationFinished(false);
  };

  const insertFormat = (prefix: string, suffix: string) => {
    const el = document.getElementById('comp-body') as HTMLTextAreaElement;
    if (!el) return;
    
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const text = el.value;
    
    const before = text.substring(0, start);
    const selected = text.substring(start, end);
    const after = text.substring(end);
    
    const newText = before + prefix + selected + suffix + after;
    setBody(newText);
    
    setTimeout(() => {
      el.focus();
      if (selected.length === 0) {
        el.setSelectionRange(start + prefix.length, start + prefix.length);
      } else {
        el.setSelectionRange(start, start + prefix.length + selected.length + suffix.length);
      }
    }, 0);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-8" id="compose-container">
      
      {/* Simulation Sending Overlay Status Pane */}
      {isSendingActive && (
        <div id="sending-overlay" className="lg:col-span-3 bg-[#0d0e11] border border-red-950 p-6 rounded-2xl shadow-2xl relative overflow-hidden flex flex-col gap-6 animate-fadeIn">
          {/* Top Info Header */}
          <div className="flex justify-between items-start">
            <div>
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-red-500 animate-ping" />
                <h3 className="text-lg font-title font-bold text-white">Sequential Dispatch Active</h3>
              </div>
              <p className="text-xs text-zinc-400 mt-1">
                Campaign: <strong className="text-zinc-200">{campaignName}</strong> | Dispatching emails securely.
              </p>
            </div>
            
            {simulationFinished ? (
              <span className="text-xs font-mono font-bold text-emerald-400 bg-emerald-900/20 px-3 py-1 rounded-full border border-emerald-800/50 flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5" /> Core Complete
              </span>
            ) : (
              <span className="text-xs font-mono font-bold text-red-400 bg-red-950/20 px-3 py-1 rounded-full border border-red-800/40 flex items-center gap-1">
                <Loader2 className="w-3.5 h-3.5 animate-spin" /> Batch Sending...
              </span>
            )}
          </div>

          {/* Large Progress Bar */}
          <div>
            <div className="flex justify-between text-xs text-zinc-400 font-mono mb-2">
              <span>Delivery Pipeline</span>
              <span>{Math.round((simulationIndex / recipients.length) * 100)}% Complete</span>
            </div>
            <div className="w-full bg-zinc-900 border border-zinc-800/50 h-3 rounded-full overflow-hidden p-0.5">
              <div 
                className="bg-gradient-to-r from-red-600 to-red-500 h-full rounded-full transition-all duration-300"
                style={{ width: `${(simulationIndex / recipients.length) * 100}%` }}
              />
            </div>
            <div className="flex justify-between items-center mt-3 text-xs text-zinc-500">
              <span>Sent {simulationIndex} of {recipients.length} messages</span>
              <span className="font-mono text-[11px]">Success rate: {Math.round((simulationLogs.filter(l => l.status === 'success').length / (simulationLogs.length || 1)) * 100)}%</span>
            </div>
          </div>

          {/* Live Dispatch Ticker */}
          <div className="bg-black/40 border border-zinc-900 rounded-xl p-4 flex-1 max-h-56 overflow-y-auto">
            <span className="text-[10px] uppercase font-mono tracking-widest text-zinc-500 block mb-3">SMTP Live Feed Diagnostics</span>
            <div className="space-y-2 text-xs font-mono">
              {simulationLogs.map((log, index) => (
                <div key={log.id || index} className="flex justify-between items-start gap-4 py-1.5 border-b border-zinc-950 last:border-0">
                  <span className="text-zinc-300 truncate max-w-xs md:max-w-md">
                    → [{simulationLogs.length - index}] Connecting check: Deliver to <span className="text-red-400">{log.recipient}</span>
                  </span>
                  <span className={`text-[10px] shrink-0 font-bold ${log.status === 'success' ? 'text-emerald-400' : 'text-red-400'}`}>
                    {log.status === 'success' ? 'SUCCESS [OK]' : 'DEFER [FAILED]'}
                  </span>
                </div>
              ))}
              {simulationLogs.length === 0 && (
                <p className="text-zinc-600 italic text-center py-4">Awaiting SMTP handshake authorization...</p>
              )}
            </div>
          </div>

          {/* Form Reset / Redirect Buttons */}
          <div className="flex justify-end gap-3 border-t border-zinc-900 pt-4">
            {simulationFinished ? (
              <button
                id="sending-audit-done"
                onClick={handleComposeReset}
                className="bg-red-600 hover:bg-red-500 text-white font-semibold py-2 px-6 rounded-lg text-sm flex items-center gap-2 transition-all shadow-md shadow-red-900/30"
              >
                <span>Write New Campaign</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                id="sending-audit-pause"
                onClick={() => setIsSendingActive(false)}
                className="bg-zinc-800 hover:bg-zinc-700 text-zinc-200 font-semibold py-2 px-5 rounded-lg text-sm flex items-center gap-1.5 transition-all"
              >
                <Pause className="w-4 h-4" />
                <span>Pause Batch</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Main Compose Creator Form */}
      {!isSendingActive && (
        <>
          {/* Creator Form Sidebar/Left Panel */}
          <form 
            id="compose-form"
            onSubmit={handleStartSend} 
            className="lg:col-span-2 bg-neutral-900 border border-neutral-800 p-4 sm:p-8 rounded-xl space-y-6 hover:border-neutral-700 transition-colors w-full"
          >
            <div className="flex flex-col sm:flex-row sm:justify-between sm:items-start gap-4">
              <div>
                <h2 className="text-xl font-bold text-white">Create Outreach Sequence</h2>
                <p className="text-sm text-neutral-400 mt-1">Configure headers, tag metrics, and trigger campaigns instantly.</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setCampaignName('');
                  setSubject('');
                  setBody('');
                  setScheduledDate('');
                  setRecipients([]);
                  setSelectedTemplateId('');
                  addToast('Form cleared.', 'success');
                }}
                className="text-xs text-neutral-500 hover:text-white transition-colors px-3 py-1.5 border border-neutral-700 hover:bg-neutral-800 rounded-lg flex items-center gap-1.5 self-start sm:self-auto"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Clear Form
              </button>
            </div>

            {/* Campaign Name */}
            <div>
              <label htmlFor="comp-name" className="block text-sm font-medium text-neutral-400 mb-2">Campaign Name*</label>
              <input 
                id="comp-name"
                type="text" 
                required
                placeholder="e.g. June Lapsed Free-Trial Cohort" 
                value={campaignName}
                onChange={(e) => setCampaignName(e.target.value)}
                className="w-full bg-neutral-800 border border-neutral-700 focus:border-red-500 rounded-lg py-2.5 px-4 text-white placeholder-neutral-500 outline-none transition-colors"
              />
            </div>

            {/* Category selection and Template Loader row */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label htmlFor="comp-tag" className="block text-sm font-medium text-neutral-400 mb-2">Metric Campaign Tag</label>
                <div className="flex gap-2">
                  <select 
                    id="comp-tag"
                    value={selectedTag}
                    onChange={(e) => setSelectedTag(e.target.value as CampaignTag)}
                    className="flex-grow bg-neutral-800 border border-neutral-700 focus:border-red-500 rounded-lg py-2.5 px-4 text-white outline-none transition-colors"
                  >
                    {campaignTags.map(tag => (
                      <option key={tag} value={tag}>{tag}</option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => setShowManageTags(!showManageTags)}
                    className="p-2.5 bg-neutral-800 border border-neutral-700 rounded-lg text-neutral-400 hover:text-white"
                  >
                    {showManageTags ? <X className="w-5 h-5"/> : <Edit3 className="w-5 h-5"/>}
                  </button>
                </div>
                
                {showManageTags && (
                  <div className="mt-4 p-5 bg-neutral-900 border border-neutral-700/50 rounded-2xl space-y-5 animate-slideUp shadow-2xl relative overflow-hidden">
                    {/* Background accent */}
                    <div className="absolute top-0 right-0 w-32 h-32 bg-red-600/5 rounded-full -mr-16 -mt-16 blur-3xl pointer-events-none" />
                    
                    <div className="flex justify-between items-center pb-2.5 border-b border-neutral-800/80">
                      <div className="flex items-center gap-2.5">
                        <div className="w-1.5 h-4 bg-red-600 rounded-full shadow-[0_0_8px_rgba(220,38,38,0.4)]" />
                        <span className="text-[11px] uppercase font-black tracking-widest text-neutral-200">Email Set Control</span>
                      </div>
                    </div>

                    <div className="flex gap-2">
                      <input 
                        type="text"
                        value={newTagInput}
                        onChange={(e) => setNewTagInput(e.target.value)}
                        placeholder="Add new outreach set..."
                        className="flex-grow bg-neutral-800 border border-neutral-700 rounded-xl py-2 px-3 text-xs text-white outline-none focus:border-red-500/50 transition-all shadow-inner"
                      />
                      <button 
                        type="button" 
                        onClick={handleAddTagLocal} 
                        className="bg-red-600 hover:bg-red-500 active:scale-95 px-4 py-2 rounded-xl text-white text-xs font-bold transition-all shadow-lg shadow-red-600/20"
                      >
                        ADD
                      </button>
                    </div>

                    <div className="space-y-1.5 max-h-[180px] overflow-y-auto pr-1 custom-scrollbar">
                      {campaignTags.length === 0 ? (
                        <div className="py-8 text-center border border-dashed border-neutral-800 rounded-xl">
                          <span className="text-[10px] text-neutral-600 uppercase tracking-widest font-medium">No Custom Sets Found</span>
                        </div>
                      ) : (
                        campaignTags.map((tag, idx) => (
                          <div key={tag} className="flex justify-between items-center bg-neutral-800/40 px-3 py-2.5 rounded-xl border border-neutral-800/50 group hover:border-neutral-700 transition-all hover:bg-neutral-800">
                            {editingTagIndex === idx ? (
                              <div className="flex-grow flex gap-2">
                                <input 
                                  type="text"
                                  value={editTagValue}
                                  onChange={(e) => setEditTagValue(e.target.value)}
                                  className="flex-grow bg-neutral-900 border border-neutral-700 rounded-lg px-2.5 py-1.5 text-xs text-white outline-none focus:border-emerald-500/50"
                                  autoFocus
                                  onKeyDown={(e) => e.key === 'Enter' && handleSaveTagRenameLocal()}
                                />
                                <button onClick={handleSaveTagRenameLocal} className="text-emerald-500 hover:text-emerald-400 p-1 bg-emerald-500/10 rounded-lg">
                                  <CheckCircle2 className="w-4 h-4" />
                                </button>
                                <button onClick={() => setEditingTagIndex(null)} className="text-neutral-500 hover:text-neutral-400 p-1">
                                  <X className="w-4 h-4" />
                                </button>
                              </div>
                            ) : (
                              <>
                                <div className="flex items-center gap-2">
                                  <div className="w-1.5 h-1.5 bg-neutral-700 rounded-full" />
                                  <span className="text-xs text-neutral-300 group-hover:text-white transition-colors truncate max-w-[140px]">{tag}</span>
                                </div>
                                <div className="flex gap-1.5 opacity-0 group-hover:opacity-100 transition-opacity">
                                  <button 
                                    type="button" 
                                    onClick={(e) => {
                                      e.preventDefault();
                                      e.stopPropagation();
                                      setEditingTagIndex(idx);
                                      setEditTagValue(tag);
                                    }} 
                                    className="text-neutral-500 hover:text-white transition-colors p-1.5 hover:bg-neutral-700 rounded-lg"
                                    title="Rename"
                                  >
                                    <Edit3 className="w-3.5 h-3.5"/>
                                  </button>
                                  <button 
                                    type="button" 
                                    onClick={(e) => handleDeleteTagLocal(e, tag)} 
                                    className="text-neutral-500 hover:text-red-500 transition-colors p-1.5 hover:bg-red-500/10 rounded-lg"
                                    title="Remove Set"
                                  >
                                    <Trash2 className="w-3.5 h-3.5"/>
                                  </button>
                                </div>
                              </>
                            )}
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>

              <div>
                <label htmlFor="comp-template" className="block text-sm font-medium text-neutral-400 mb-2">Load Local Template</label>
                <select 
                  id="comp-template"
                  value={selectedTemplateId}
                  onChange={handleTemplateChange}
                  className="w-full bg-neutral-800 border border-neutral-700 focus:border-red-500 rounded-lg py-2.5 px-4 text-white outline-none transition-colors"
                >
                  <option value="">-- Start from scratch --</option>
                  {templates.map(t => (
                    <option key={t.id} value={t.id}>{t.name} ({t.category})</option>
                  ))}
                  <option value="custom">-- Dynamic Custom fields --</option>
                </select>
              </div>
            </div>

            {/* Subject line */}
            <div>
              <label htmlFor="comp-subject" className="block text-sm font-medium text-neutral-400 mb-2">Subject Line*</label>
              <input 
                id="comp-subject"
                type="text" 
                required
                placeholder="Enter email subject line. Customize with {name} merges." 
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="w-full bg-neutral-800 border border-neutral-700 focus:border-red-500 rounded-lg py-2.5 px-4 text-white placeholder-neutral-500 outline-none transition-colors"
              />
            </div>

            {/* Rich Text Message Body */}
            <div>
              <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-2 sm:gap-0 mb-2">
                <div className="flex flex-wrap items-center gap-2 sm:gap-3">
                  <label htmlFor="comp-body" className="block text-sm font-medium text-neutral-400">Email Body Message*</label>
                  <button
                    type="button"
                    onClick={() => setShowPreview(true)}
                    disabled={!body.trim()}
                    className="flex items-center gap-1.5 text-[10px] bg-neutral-800 hover:bg-neutral-700 border border-neutral-700 text-neutral-300 px-2 py-0.5 rounded transition-all disabled:opacity-50 disabled:cursor-not-allowed group"
                    title="Preview Email"
                  >
                    <Eye className="w-3 h-3 group-hover:text-white" />
                    <span>PREVIEW</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleHumanize}
                    disabled={isHumanizing || !body.trim()}
                    className="flex items-center gap-1.5 text-[10px] bg-red-600/10 hover:bg-red-600 border border-red-500/20 text-red-500 hover:text-white px-2 py-0.5 rounded transition-all disabled:opacity-50 disabled:cursor-not-allowed group"
                    title="Humanize and fix grammar with AI"
                  >
                    {isHumanizing ? <Loader2 className="w-3 h-3 animate-spin" /> : <Sparkles className="w-3 h-3 group-hover:animate-pulse" />}
                    <span>{isHumanizing ? 'HUMANIZING...' : 'HUMANIZE BODY'}</span>
                  </button>
                </div>
                <span className="text-xs text-neutral-500 self-end sm:self-auto">{wordCount} words / {charCount} chars</span>
              </div>
              <div className="bg-neutral-800 border border-neutral-700 rounded-lg overflow-hidden focus-within:border-red-500 transition-colors flex flex-col">
                <div className="flex items-center gap-1 p-2 border-b border-neutral-700 bg-neutral-900/50">
                  <button type="button" onClick={() => insertFormat('<b>', '</b>')} className="p-1.5 text-neutral-400 hover:text-white hover:bg-neutral-700 rounded transition-colors" title="Bold">
                    <Bold className="w-4 h-4" />
                  </button>
                  <button type="button" onClick={() => insertFormat('<i>', '</i>')} className="p-1.5 text-neutral-400 hover:text-white hover:bg-neutral-700 rounded transition-colors" title="Italic">
                    <Italic className="w-4 h-4" />
                  </button>
                  <button type="button" onClick={() => insertFormat('<u>', '</u>')} className="p-1.5 text-neutral-400 hover:text-white hover:bg-neutral-700 rounded transition-colors" title="Underline">
                    <Underline className="w-4 h-4" />
                  </button>
                  <div className="w-px h-4 bg-neutral-700 mx-1"></div>
                  <button type="button" onClick={() => insertFormat('<a href="">', '</a>')} className="p-1.5 text-neutral-400 hover:text-white hover:bg-neutral-700 rounded transition-colors" title="Link">
                    <Link2 className="w-4 h-4" />
                  </button>
                </div>
                <textarea 
                  id="comp-body"
                  required
                  rows={8}
                  placeholder="Hi {name},&#10;&#10;Write your high-converting dispatch copy here. You can use dynamic labels like {name} and {sender_name}."
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  className="w-full bg-transparent border-0 p-4 text-white placeholder-neutral-500 outline-none leading-relaxed resize-y min-h-[140px]"
                />
              </div>
              <div className="mt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-neutral-500">
                <p>💡 Tip: Use <code className="text-neutral-300 font-mono bg-neutral-800 border border-neutral-700 px-1 rounded">{`{name}`}</code> to insert lead target names.</p>
                <p>Category: <span className="text-red-500 font-medium">{selectedTag}</span></p>
              </div>
            </div>

            {/* Scheduled Dispatch */}
            <div className="bg-neutral-800/30 border border-neutral-800 rounded-xl p-4 sm:p-5">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <CalendarClock className="w-4 h-4 text-neutral-400" />
                  <h3 className="text-sm font-medium text-white">Dispatch Timing</h3>
                </div>
                {scheduledDate && (
                  <button 
                    type="button" 
                    onClick={() => setScheduledDate('')}
                    className="text-xs text-red-400 hover:text-red-300 transition-colors"
                  >
                    Clear Schedule
                  </button>
                )}
              </div>
              
              <div className="flex flex-col sm:flex-row gap-3">
                <div className="grid grid-cols-3 gap-3 sm:flex-1">
                  <button 
                    type="button" 
                    onClick={() => setScheduledDate('')}
                    className={`flex flex-col items-center justify-center py-2.5 px-2 rounded-xl border transition-all ${!scheduledDate ? 'bg-red-500/10 border-red-500/30 text-red-400 ring-1 ring-red-500/20' : 'bg-neutral-900/50 border-neutral-800 text-neutral-400 hover:text-white hover:border-neutral-700 hover:bg-neutral-800'}`}
                  >
                    <Send className="w-4 h-4 mb-1" />
                    <span className="text-[11px] font-medium text-center">Send Now</span>
                  </button>

                  <button 
                    type="button" 
                    onClick={() => {
                       const d = new Date(); 
                       d.setHours(d.getHours() + 2); 
                       d.setMinutes(0);
                       d.setSeconds(0);
                       d.setMilliseconds(0);
                       setScheduledDate(d.toISOString());
                    }}
                    className="flex flex-col items-center justify-center py-2.5 px-2 rounded-xl border transition-all bg-neutral-900/50 border-neutral-800 text-neutral-400 hover:text-white hover:border-neutral-700 hover:bg-neutral-800 active:scale-95"
                  >
                    <Clock className="w-4 h-4 mb-1" />
                    <span className="text-[11px] font-medium text-center">In 2 Hrs</span>
                  </button>

                  <button 
                    type="button" 
                    onClick={() => {
                       const d = new Date(); 
                       d.setDate(d.getDate() + 1); 
                       d.setHours(9, 0, 0, 0);
                       setScheduledDate(d.toISOString());
                    }}
                    className="flex flex-col items-center justify-center py-2.5 px-2 rounded-xl border transition-all bg-neutral-900/50 border-neutral-800 text-neutral-400 hover:text-white hover:border-neutral-700 hover:bg-neutral-800 active:scale-95"
                  >
                    <CalendarClock className="w-4 h-4 mb-1" />
                    <span className="text-[11px] font-medium text-center">Tmw 9am</span>
                  </button>
                </div>
                
                <div className="sm:flex-[1.4] flex flex-col sm:flex-row gap-3">
                  {/* Date Picker Section */}
                  <div 
                    onClick={() => {
                      const d = scheduledDate ? new Date(scheduledDate) : new Date();
                      setViewMonth(d.getMonth());
                      setViewYear(d.getFullYear());
                      setIsDatePickerOpen(true);
                    }}
                    className={`relative flex-1 flex flex-col items-start justify-center p-2.5 rounded-xl border transition-all cursor-pointer ${scheduledDate ? 'bg-purple-500/10 border-purple-500/30 text-purple-400 ring-1 ring-purple-500/20' : 'bg-neutral-900/50 border-neutral-800 text-neutral-400 hover:border-neutral-700 hover:bg-neutral-800'}`}
                  >
                    <span className="text-[10px] font-medium uppercase tracking-wider mb-1 flex items-center gap-1.5 opacity-80 w-full">
                      <Calendar className="w-3.5 h-3.5" /> Dispatch Date
                    </span>
                    <span className="text-sm font-medium text-white">
                      {scheduledDate 
                        ? new Date(scheduledDate).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' })
                        : 'Select date'
                      }
                    </span>
                  </div>

                  {/* Time Picker Section */}
                  <div 
                    onClick={() => setIsTimePickerOpen(true)}
                    className={`relative flex-1 flex flex-col items-start justify-center p-2.5 rounded-xl border transition-all cursor-pointer ${scheduledDate ? 'bg-purple-500/10 border-purple-500/30 text-purple-400 ring-1 ring-purple-500/20' : 'bg-neutral-900/50 border-neutral-800 text-neutral-400 hover:border-neutral-700 hover:bg-neutral-800'}`}
                  >
                    <span className="text-[10px] font-medium uppercase tracking-wider mb-1 flex items-center gap-1.5 opacity-80 w-full">
                      <Clock className="w-3.5 h-3.5" /> Dispatch Time (with Sec)
                    </span>
                    <span className="text-sm font-medium text-white">
                      {scheduledDate 
                        ? (() => {
                            const parsed = new Date(scheduledDate);
                            const hr = getHours12(parsed.getHours());
                            const min = parsed.getMinutes();
                            const sec = parsed.getSeconds();
                            const pm = parsed.getHours() >= 12 ? 'PM' : 'AM';
                            return `${String(hr).padStart(2, '0')}:${String(min).padStart(2, '0')}:${String(sec).padStart(2, '0')} ${pm}`;
                          })()
                        : 'Select time'
                      }
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Form actions (Save draft / send now) */}
            <div className="flex flex-col sm:flex-row justify-end items-center gap-4 border-t border-neutral-800 pt-6">
              {showDraftFeedback && (
                <span id="draft-saved-text" className="text-sm text-green-500 mr-auto animate-bounce flex items-center gap-1">
                  <CheckCircle2 className="w-4 h-4" /> Draft Saved
                </span>
              )}
              
              <button
                type="button"
                id="save-draft-btn"
                onClick={() => handleSaveDraft()}
                disabled={isDraftSaving}
                className="w-full sm:w-auto flex justify-center items-center gap-2 py-2 px-4 rounded-lg bg-neutral-800 border border-neutral-700 hover:bg-neutral-700 text-white text-sm font-medium transition-colors"
              >
                {isDraftSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                <span>Save Draft</span>
              </button>

              <button
                type="submit"
                id="send-campaign-btn"
                disabled={isSendingActive || isDraftSaving}
                className="w-full sm:w-auto flex justify-center items-center gap-2 py-2 px-6 rounded-lg bg-red-600 hover:bg-red-700 disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-red-600 text-white text-sm font-medium shadow-sm transition-all duration-200 cursor-pointer"
              >
                {scheduledDate ? <CalendarClock className="w-4 h-4" /> : <Send className="w-4 h-4 animate-pulse" />}
                <span>{scheduledDate ? 'Schedule Campaign' : 'Launch Campaign'}</span>
              </button>
            </div>
          </form>

          {/* Right Panel: Recipient list management */}
          <div className="space-y-6" id="recipients-control-panel">
            <div className="bg-neutral-900 border border-neutral-800 p-8 rounded-xl flex flex-col h-full min-h-[300px]">
              <div>
                <h3 className="font-bold text-white text-lg">Recipients</h3>
                <p className="text-sm text-neutral-400 mt-1">Manage target mailboxes</p>
              </div>

              {/* Tag text input for recipient */}
              <div className="mt-6 flex flex-col gap-4">
                <div>
                  <label htmlFor="recipient-tag-input" className="block text-sm font-medium text-neutral-400 mb-2">Fast add mailbox</label>
                  <div className="relative">
                    <input
                      id="recipient-tag-input"
                      type="text"
                      placeholder="Enter email and press Enter/comma"
                      value={recipientInput}
                      onChange={(e) => setRecipientInput(e.target.value)}
                      onKeyDown={handleRecipientKeyDown}
                      className="w-full bg-neutral-800 border border-neutral-700 focus:border-red-500 rounded-lg py-2.5 px-4 pr-10 text-sm text-white placeholder-neutral-500 outline-none transition-colors"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (recipientInput.trim()) {
                          processEmailInput(recipientInput);
                          setRecipientInput('');
                        }
                      }}
                      className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-neutral-400 hover:text-white bg-neutral-700 hover:bg-neutral-600 rounded drop-shadow-sm transition-colors"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Paste bulk list support box */}
                <div>
                  <label htmlFor="bulk-recipient-box" className="block text-sm font-medium text-neutral-400 mb-2">Bulk Paste box</label>
                  <textarea
                    id="bulk-recipient-box"
                    rows={2}
                    onPaste={handleBulkPaste}
                    placeholder="Paste csv list here..."
                    className="w-full bg-neutral-800 border border-neutral-700 focus:border-red-500 rounded-lg py-2.5 px-4 text-sm text-white placeholder-neutral-500 outline-none transition-colors"
                  />
                </div>
              </div>

              {/* Email layout logs or constraints feedback */}
              {recipientError && (
                <div id="recipient-error-pane" className="flex items-center gap-1.5 text-sm text-amber-500 mt-4 bg-amber-500/10 border border-amber-500/20 p-3 rounded-lg">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{recipientError}</span>
                </div>
              )}

              {/* Tag chips of recipients */}
              <div className="mt-6 flex-1 flex flex-col justify-between">
                <div>
                  <div className="flex justify-between items-center text-sm font-medium text-neutral-400 pb-3 border-b border-neutral-800 mb-3">
                    <span>Inbound List</span>
                    <div className="flex items-center gap-4">
                      <span>{recipients.length} Recipient{recipients.length === 1 ? '' : 's'}</span>
                      {recipients.length > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            setRecipients([]);
                            addToast('Recipients cleared', 'success');
                          }}
                          className="text-xs text-red-500 hover:text-red-400 font-bold tracking-wider uppercase transition-colors"
                        >
                          Clear
                        </button>
                      )}
                    </div>
                  </div>
                  
                  <div className="flex flex-wrap gap-2 max-h-[160px] overflow-y-auto pr-1">
                    {recipients.map((email, idx) => (
                      <div 
                        key={idx} 
                        className="inline-flex items-center gap-1.5 text-xs font-medium bg-neutral-800 text-neutral-300 border border-neutral-700 px-2.5 py-1.5 rounded-md"
                      >
                        <span className="truncate max-w-[170px]">{email}</span>
                        <button 
                          type="button" 
                          onClick={() => removeRecipient(idx)}
                          className="text-neutral-500 hover:text-red-500 transition-colors"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                    {recipients.length === 0 && (
                      <div className="text-center text-neutral-500 text-sm py-8 w-full border border-dashed border-neutral-700/50 rounded-lg">
                        Empty distribution set. Type or copy-paste some addresses.
                      </div>
                    )}
                  </div>
                </div>

                <div className="border-t border-neutral-800 pt-4 mt-4">
                  <p className="text-xs text-neutral-500">
                    ⚠️ Delivery throttling is active. Sends 1 email every second to prevent deliverability issues.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </>
      )}

      {typeof document !== 'undefined' && document.body && createPortal(
        <AnimatePresence>
          {showPreview && (
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-[100] flex items-center justify-center p-4 sm:p-6 bg-black/70 backdrop-blur-md popup-backdrop"
              onClick={() => setShowPreview(false)}
            >
              <motion.div 
                initial={{ opacity: 0, scale: 0.95, y: 10 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95, y: 10 }}
                className="bg-neutral-900 border border-neutral-800 rounded-2xl w-full max-w-3xl overflow-hidden shadow-2xl flex flex-col max-h-[calc(100vh-2rem)] sm:max-h-[calc(100vh-4rem)]"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="p-6 flex justify-between items-start border-b border-neutral-800 bg-neutral-900/50 shrink-0">
                  <div>
                    <h3 className="text-xl font-bold text-white mb-1">Email Preview</h3>
                    <div className="flex items-center gap-2 text-xs text-neutral-400">
                      <span>Mock rendered output</span>
                    </div>
                  </div>
                  <button 
                    onClick={() => setShowPreview(false)}
                    className="p-2 text-neutral-400 hover:text-white hover:bg-neutral-800 rounded-lg transition-colors"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
                
                <div className="p-4 sm:px-6 sm:py-5 shrink-0">
                  <div className="space-y-2">
                    <div className="flex flex-col sm:flex-row sm:items-start gap-1 sm:gap-3 text-sm">
                      <span className="text-neutral-500 w-16 font-medium shrink-0">From:</span>
                      <span className="text-white">{senderName}</span>
                    </div>
                    <div className="flex flex-col sm:flex-row sm:items-start gap-1 sm:gap-3 text-sm">
                      <span className="text-neutral-500 w-16 font-medium shrink-0">To:</span>
                      <span className="text-white max-w-full overflow-hidden text-ellipsis whitespace-nowrap">
                        John Doe &lt;john.doe@example.com&gt;
                      </span>
                    </div>
                    <div className="flex flex-col sm:flex-row sm:items-start gap-1 sm:gap-3 text-sm">
                      <span className="text-neutral-500 w-16 font-medium shrink-0">Subject:</span>
                      <span className="text-white font-medium">{subject.replace(/{name}/g, 'John Doe')}</span>
                    </div>
                  </div>
                </div>

                <div className="bg-neutral-950 border-t border-neutral-800 flex flex-col min-h-0 flex-1">
                  <div className="px-4 py-3 sm:px-6 bg-neutral-900/50 border-b border-neutral-800 shrink-0">
                    <span className="text-xs text-neutral-500 uppercase tracking-wider font-semibold">Message Preview</span>
                  </div>
                  <div className="overflow-y-auto min-h-0 flex-1">
                    <div className="p-4 sm:p-6 pb-8 sm:pb-10">
                      <div 
                        className="prose prose-invert prose-sm max-w-none text-neutral-300 leading-relaxed whitespace-pre-wrap"
                        dangerouslySetInnerHTML={{ 
                          __html: body
                            .replace(/{name}/g, 'John Doe')
                            .replace(/{sender_name}/g, senderName || 'Security Team')
                            .replace(/{campaign_tag}/g, selectedTag)
                            .replace(/\n/g, '<br/>') 
                        }}
                      />
                    </div>
                  </div>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>,
        document.getElementById('app-root-layout') || document.body
      )}

      {typeof document !== 'undefined' && document.body && createPortal(
        <AnimatePresence>
          {isDatePickerOpen && (
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="fixed inset-0 z-[10000] flex items-center justify-center p-4 bg-black/70 backdrop-blur-md popup-backdrop" 
              onClick={() => setIsDatePickerOpen(false)}
            >
              <motion.div 
                initial={{ opacity: 0, scale: 0.95, y: 15 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95, y: 15 }}
                transition={{ duration: 0.2 }}
                className="w-full max-w-[360px] bg-neutral-900 border border-neutral-800 rounded-2xl shadow-2xl overflow-hidden text-neutral-300"
                onClick={(e) => e.stopPropagation()}
              >
                {/* Header */}
                <div className="flex items-center justify-between p-4 border-b border-neutral-800 bg-neutral-900">
                  <span className="font-semibold text-white tracking-wide">Select Date</span>
                  <button 
                    type="button" 
                    onClick={() => setIsDatePickerOpen(false)}
                    className="p-1.5 rounded-lg text-neutral-400 hover:text-white hover:bg-neutral-800 transition-colors"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {/* View selectors */}
                <div className="p-4 flex gap-2 items-center justify-between bg-neutral-950/40">
                  <div className="flex gap-2">
                    {/* Month Dropdown */}
                    <select 
                      value={viewMonth}
                      onChange={(e) => setViewMonth(Number(e.target.value))}
                      className="bg-neutral-900 border border-neutral-800 text-xs rounded-lg px-2 py-1 text-white font-medium focus:ring-1 focus:ring-red-500/50 outline-none cursor-pointer"
                    >
                      {monthsList.map((m, idx) => (
                        <option key={m} value={idx}>{m}</option>
                      ))}
                    </select>

                    {/* Year Dropdown */}
                    <select 
                      value={viewYear}
                      onChange={(e) => setViewYear(Number(e.target.value))}
                      className="bg-neutral-900 border border-neutral-800 text-xs rounded-lg px-2 py-1 text-white font-medium focus:ring-1 focus:ring-red-500/50 outline-none cursor-pointer"
                    >
                      {yearsList.map(y => (
                        <option key={y} value={y}>{y}</option>
                      ))}
                    </select>
                  </div>

                  {/* Prev/Next arrows */}
                  <div className="flex gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        if (viewMonth === 0) {
                          setViewMonth(11);
                          setViewYear(prev => prev - 1);
                        } else {
                          setViewMonth(prev => prev - 1);
                        }
                      }}
                      className="p-1 rounded bg-neutral-900 border border-neutral-800 hover:bg-neutral-800 text-neutral-300 hover:text-white transition-colors cursor-pointer"
                    >
                      &lt;
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (viewMonth === 11) {
                          setViewMonth(0);
                          setViewYear(prev => prev + 1);
                        } else {
                          setViewMonth(prev => prev + 1);
                        }
                      }}
                      className="p-1 rounded bg-neutral-900 border border-neutral-800 hover:bg-neutral-800 text-neutral-300 hover:text-white transition-colors cursor-pointer"
                    >
                      &gt;
                    </button>
                  </div>
                </div>

                {/* Presets */}
                <div className="px-4 py-2 border-b border-neutral-800 flex gap-2 justify-center bg-neutral-950/20">
                  <button
                    type="button"
                    onClick={selectToday}
                    className="text-xs px-3 py-1 bg-neutral-800 border border-neutral-700 hover:bg-neutral-700 hover:text-white rounded-md transition-colors cursor-pointer"
                  >
                    Today
                  </button>
                  <button
                    type="button"
                    onClick={selectTomorrow}
                    className="text-xs px-3 py-1 bg-neutral-800 border border-neutral-700 hover:bg-neutral-700 hover:text-white rounded-md transition-colors cursor-pointer"
                  >
                    Tomorrow
                  </button>
                </div>

                {/* Calendar Grid */}
                <div className="p-4">
                  <div className="grid grid-cols-7 gap-1 text-center text-xs font-semibold text-neutral-500 mb-2">
                    <span>Su</span><span>Mo</span><span>Tu</span><span>We</span><span>Th</span><span>Fr</span><span>Sa</span>
                  </div>
                  <div className="grid grid-cols-7 gap-1 text-center text-xs">
                    {calendarCells.map((cell, idx) => {
                      const cellDate = new Date(cell.year, cell.month, cell.day);
                      const isToday = new Date().toDateString() === cellDate.toDateString();
                      const isSelected = scheduledDate && new Date(scheduledDate).toDateString() === cellDate.toDateString();
                      
                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => {
                            handleDateSelect(cellDate);
                          }}
                          className={`
                            aspect-square flex items-center justify-center rounded-lg transition-all font-medium text-xs cursor-pointer
                            ${!cell.isCurrentMonth ? 'text-neutral-600 hover:bg-neutral-800/40' : 'text-neutral-200'}
                            ${isSelected ? 'bg-red-650 text-white font-bold shadow-lg shadow-red-600/20 scale-105' : 'hover:bg-neutral-800 hover:text-white'}
                            ${isToday && !isSelected ? 'border border-red-500/40 text-red-400' : ''}
                          `}
                        >
                          {cell.day}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Footer */}
                <div className="p-3 bg-neutral-950 border-t border-neutral-800 flex justify-end gap-2">
                  <button 
                    type="button" 
                    onClick={() => {
                      setScheduledDate('');
                      setIsDatePickerOpen(false);
                    }}
                    className="text-xs px-3 py-1.5 text-neutral-400 hover:text-white hover:bg-neutral-800 rounded-lg transition-colors cursor-pointer"
                  >
                    Clear Schedule
                  </button>
                  <button 
                    type="button" 
                    onClick={() => setIsDatePickerOpen(false)}
                    className="text-xs px-4 py-1.5 bg-red-600 hover:bg-red-500 text-white font-medium rounded-lg transition-colors shadow-lg shadow-red-600/10 cursor-pointer"
                  >
                    Done
                  </button>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>,
        document.getElementById('app-root-layout') || document.body
      )}

      {typeof document !== 'undefined' && document.body && createPortal(
        <AnimatePresence>
          {isTimePickerOpen && (
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="fixed inset-0 z-[10000] flex items-center justify-center p-4 bg-black/70 backdrop-blur-md popup-backdrop" 
              onClick={() => setIsTimePickerOpen(false)}
            >
              <motion.div 
                initial={{ opacity: 0, scale: 0.95, y: 15 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95, y: 15 }}
                transition={{ duration: 0.2 }}
                className="w-full max-w-[320px] bg-neutral-900 border border-neutral-800 rounded-2xl shadow-2xl overflow-hidden text-neutral-300"
                onClick={(e) => e.stopPropagation()}
              >
                {/* Header */}
                <div className="flex items-center justify-between p-4 border-b border-neutral-800 bg-neutral-900">
                  <span className="font-semibold text-white tracking-wide">Select Time (with Sec)</span>
                  <button 
                    type="button" 
                    onClick={() => setIsTimePickerOpen(false)}
                    className="p-1.5 rounded-lg text-neutral-400 hover:text-white hover:bg-neutral-800 transition-colors"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

            {/* Presets Grid */}
            <div className="p-3 bg-neutral-950/40 border-b border-neutral-800 grid grid-cols-3 gap-1.5">
              <button
                type="button"
                onClick={() => {
                  const d = new Date();
                  setScheduledDate(d.toISOString());
                }}
                className="text-[10px] py-1 bg-neutral-800 hover:bg-neutral-700 hover:text-white rounded text-center transition-colors font-medium cursor-pointer"
              >
                Now
              </button>
              <button
                type="button"
                onClick={() => {
                  const d = new Date();
                  d.setMinutes(d.getMinutes() + 5);
                  setScheduledDate(d.toISOString());
                }}
                className="text-[10px] py-1 bg-neutral-800 hover:bg-neutral-700 hover:text-white rounded text-center transition-colors font-medium cursor-pointer"
              >
                +5 Min
              </button>
              <button
                type="button"
                onClick={() => {
                  const d = new Date();
                  d.setMinutes(d.getMinutes() + 30);
                  setScheduledDate(d.toISOString());
                }}
                className="text-[10px] py-1 bg-neutral-800 hover:bg-neutral-700 hover:text-white rounded text-center transition-colors font-medium cursor-pointer"
              >
                +30 Min
              </button>
              <button
                type="button"
                onClick={() => {
                  const d = new Date();
                  d.setHours(d.getHours() + 1);
                  setScheduledDate(d.toISOString());
                }}
                className="text-[10px] py-1 bg-neutral-800 hover:bg-neutral-700 hover:text-white rounded text-center transition-colors font-medium cursor-pointer"
              >
                +1 Hr
              </button>
              <button
                type="button"
                onClick={() => {
                  const d = new Date();
                  d.setHours(d.getHours() + 2);
                  setScheduledDate(d.toISOString());
                }}
                className="text-[10px] py-1 bg-neutral-800 hover:bg-neutral-700 hover:text-white rounded text-center transition-colors font-medium cursor-pointer"
              >
                +2 Hr
              </button>
              <button
                type="button"
                onClick={() => {
                  setScheduledDate('');
                }}
                className="text-[10px] py-1 bg-red-950/55 border border-red-900/30 text-red-400 hover:bg-red-900/40 rounded text-center transition-colors font-medium cursor-pointer"
              >
                Reset
              </button>
            </div>

            {/* Column Pickers */}
            <div className="p-4">
              <div className="grid grid-cols-4 gap-2 h-44">
                {/* Hours */}
                <div className="flex flex-col">
                  <span className="text-[9px] text-center font-bold text-neutral-500 mb-1">HR</span>
                  <div ref={hourScrollRef} className="h-36 overflow-y-auto bg-neutral-950 border border-neutral-800 rounded-lg py-1 scrollbar-thin">
                    {Array.from({ length: 12 }, (_, i) => i + 1).map(h => {
                      const parsed = scheduledDate ? new Date(scheduledDate) : new Date();
                      const currentHour12 = getHours12(parsed.getHours());
                      const isSel = currentHour12 === h;
                      return (
                        <button
                          key={h}
                          type="button"
                          data-selected={isSel}
                          onClick={() => handleTimeChange('hour', h)}
                          className={`w-full py-1 text-center text-xs rounded transition-colors cursor-pointer ${isSel ? 'bg-red-600 text-white font-bold' : 'text-neutral-400 hover:bg-neutral-800 hover:text-white'}`}
                        >
                          {String(h).padStart(2, '0')}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Minutes */}
                <div className="flex flex-col">
                  <span className="text-[9px] text-center font-bold text-neutral-500 mb-1">MIN</span>
                  <div ref={minuteScrollRef} className="h-36 overflow-y-auto bg-neutral-950 border border-neutral-800 rounded-lg py-1 scrollbar-thin">
                    {Array.from({ length: 60 }, (_, i) => i).map(m => {
                      const parsed = scheduledDate ? new Date(scheduledDate) : new Date();
                      const currentMinute = parsed.getMinutes();
                      const isSel = currentMinute === m;
                      return (
                        <button
                          key={m}
                          type="button"
                          data-selected={isSel}
                          onClick={() => handleTimeChange('minute', m)}
                          className={`w-full py-1 text-center text-xs rounded transition-colors cursor-pointer ${isSel ? 'bg-red-600 text-white font-bold' : 'text-neutral-400 hover:bg-neutral-800 hover:text-white'}`}
                        >
                          {String(m).padStart(2, '0')}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Seconds */}
                <div className="flex flex-col">
                  <span className="text-[9px] text-center font-bold text-neutral-500 mb-1">SEC</span>
                  <div ref={secondScrollRef} className="h-36 overflow-y-auto bg-neutral-950 border border-neutral-800 rounded-lg py-1 scrollbar-thin">
                    {Array.from({ length: 60 }, (_, i) => i).map(s => {
                      const parsed = scheduledDate ? new Date(scheduledDate) : new Date();
                      const currentSecond = parsed.getSeconds();
                      const isSel = currentSecond === s;
                      return (
                        <button
                          key={s}
                          type="button"
                          data-selected={isSel}
                          onClick={() => handleTimeChange('second', s)}
                          className={`w-full py-1 text-center text-xs rounded transition-colors cursor-pointer ${isSel ? 'bg-red-600 text-white font-bold' : 'text-neutral-400 hover:bg-neutral-800 hover:text-white'}`}
                        >
                          {String(s).padStart(2, '0')}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* AM/PM */}
                <div className="flex flex-col">
                  <span className="text-[9px] text-center font-bold text-neutral-500 mb-1">AM/PM</span>
                  <div className="h-36 flex flex-col justify-center gap-2 bg-neutral-950 border border-neutral-800 rounded-lg p-1.5">
                    {['AM', 'PM'].map(p => {
                      const parsed = scheduledDate ? new Date(scheduledDate) : new Date();
                      const currentAmpm = parsed.getHours() >= 12 ? 'PM' : 'AM';
                      const isSel = currentAmpm === p;
                      return (
                        <button
                          key={p}
                          type="button"
                          data-selected={isSel}
                          onClick={() => handleTimeChange('ampm', p)}
                          className={`w-full py-2.5 text-center text-xs font-bold rounded transition-colors cursor-pointer ${isSel ? 'bg-red-600 text-white' : 'text-neutral-400 hover:bg-neutral-800 hover:text-white'}`}
                        >
                          {p}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="p-3 bg-neutral-950 border-t border-neutral-800 flex justify-end">
              <button 
                type="button" 
                onClick={() => setIsTimePickerOpen(false)}
                className="text-xs px-4 py-1.5 bg-red-600 hover:bg-red-500 text-white font-medium rounded-lg transition-colors shadow-lg shadow-red-600/10 cursor-pointer"
              >
                Done
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.getElementById('app-root-layout') || document.body
  )}
    </div>
  );
}
