/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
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
  Wand2
} from 'lucide-react';

import { EmailTemplate, Campaign, CampaignTag, SendLog, SMTPSettings } from '../types';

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
  const [selectedTag, setSelectedTag] = useState<CampaignTag>(campaignTags[0] || '');
  const [selectedTemplateId, setSelectedTemplateId] = useState(() => initFromStorage('selectedTemplateId', ''));

  // Sync to local storage
  useEffect(() => {
    localStorage.setItem('composeState_campaignName', JSON.stringify(campaignName));
    localStorage.setItem('composeState_subject', JSON.stringify(subject));
    localStorage.setItem('composeState_body', JSON.stringify(body));
    localStorage.setItem('composeState_selectedTemplateId', JSON.stringify(selectedTemplateId));
  }, [campaignName, subject, body, selectedTemplateId]);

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
      status: 'sending',
      recipients: recipients,
      tag: selectedTag,
      openRate: 0,
      clickRate: 0,
      sentCount: 0,
      totalRecipients: recipients.length,
      timestamp: new Date().toISOString(),
    };

    onSaveCampaign(newCampaign);
    addToast('Campaign sending started', 'success');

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
    setSelectedTemplateId('');
    setRecipients([]);
    setSimulationLogs([]);
    setIsSendingActive(false);
    setSimulationFinished(false);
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
            className="lg:col-span-2 bg-neutral-900 border border-neutral-800 p-8 rounded-xl space-y-6 hover:border-neutral-700 transition-colors"
          >
            <div className="flex justify-between items-start">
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
                  setRecipients([]);
                  setSelectedTemplateId('');
                  addToast('Form cleared.', 'success');
                }}
                className="text-xs text-neutral-500 hover:text-white transition-colors px-3 py-1.5 border border-neutral-700 hover:bg-neutral-800 rounded-lg flex items-center gap-1.5"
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
              <div className="flex justify-between items-center mb-2">
                <div className="flex items-center gap-3">
                  <label htmlFor="comp-body" className="block text-sm font-medium text-neutral-400">Email Body Message*</label>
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
                <span className="text-xs text-neutral-500">{wordCount} words / {charCount} chars</span>
              </div>
              <textarea 
                id="comp-body"
                required
                rows={8}
                placeholder="Hi {name},&#10;&#10;Write your high-converting dispatch copy here. You can use dynamic labels like {name} and {sender_name}."
                value={body}
                onChange={(e) => setBody(e.target.value)}
                className="w-full bg-neutral-800 border border-neutral-700 focus:border-red-500 rounded-lg p-4 text-white placeholder-neutral-500 outline-none leading-relaxed transition-colors resize-y min-h-[180px]"
              />
              <div className="mt-2 flex items-center justify-between text-xs text-neutral-500">
                <p>💡 Tip: Use <code className="text-neutral-300 font-mono bg-neutral-800 border border-neutral-700 px-1 rounded">{`{name}`}</code> to insert lead target names.</p>
                <p>Category: <span className="text-red-500 font-medium">{selectedTag}</span></p>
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
                <Send className="w-4 h-4 animate-pulse" />
                <span>Launch Campaign</span>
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
                    <span>{recipients.length} Recipient{recipients.length === 1 ? '' : 's'}</span>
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

    </div>
  );
}
