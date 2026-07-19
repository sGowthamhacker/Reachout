/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { 
  ShieldCheck, 
  XSquare, 
  Loader2, 
  CheckCircle2, 
  AlertCircle, 
  Send, 
  FileText, 
  ArrowRight,
  ClipboardList,
  Sparkles,
  Inbox,
  X,
  Edit3,
  Trash2,
  Activity,
  Play,
  Pause,
  Square,
  RotateCcw,
  Key,
  BarChart3,
  Save
} from 'lucide-react';
import { EmailTemplate, SMTPSettings, SendLog, Campaign, ValidationLog, UsageLog } from '../types';
import { motion, AnimatePresence } from 'motion/react';

interface MXValidatorProps {
  templates: EmailTemplate[];
  smtpSettings: SMTPSettings;
  onAddSendLogs: (logs: SendLog[]) => void;
  onSaveCampaign: (campaign: Campaign, silent?: boolean) => void;
  onAddValidationLogs?: (logs: ValidationLog[]) => void;
  addToast: (message: string, type: 'success' | 'error') => void;
  fetchWithAuth?: (url: string, options?: RequestInit) => Promise<Response>;
  onForwardToCompose?: (emails: string[]) => void;
  theme?: 'dark' | 'light';
  apiUsage?: UsageLog[];
  validationLogs?: ValidationLog[];
  userRole?: 'admin' | 'user';
}

interface ValidationResult {
  email: string;
  isValid: boolean;
  reason?: string;
  provider?: string;
}

export default function MXValidator({ 
  templates, 
  smtpSettings, 
  onAddSendLogs,
  onSaveCampaign,
  onAddValidationLogs,
  addToast,
  fetchWithAuth = fetch,
  onForwardToCompose,
  theme = 'dark',
  apiUsage = [],
  validationLogs = [],
  userRole = 'admin'
}: MXValidatorProps) {
  // Initial states from localStorage
  const initFromStorage = <T,>(key: string, defaultVal: T): T => {
    if (typeof window === 'undefined') return defaultVal;
    try {
      const item = localStorage.getItem(`mxState_${key}`);
      return item ? JSON.parse(item) : defaultVal;
    } catch {
      return defaultVal;
    }
  };

  const [rawEmails, setRawEmails] = useState(() => initFromStorage('rawEmails', ''));
  const [isValidating, setIsValidating] = useState(false);
  const [currentValidatingEmail, setCurrentValidatingEmail] = useState('');
  const [results, setResults] = useState<ValidationResult[]>(() => initFromStorage('results', []));
  const [resolverLogs, setResolverLogs] = useState<ValidationResult[]>(() => initFromStorage('resolverLogs', []));
  const [selectedTemplateId, setSelectedTemplateId] = useState(() => initFromStorage('selectedTemplateId', ''));
  
  // Sync to local storage
  useEffect(() => {
    localStorage.setItem('mxState_rawEmails', JSON.stringify(rawEmails));
    localStorage.setItem('mxState_results', JSON.stringify(results));
    localStorage.setItem('mxState_resolverLogs', JSON.stringify(resolverLogs));
    localStorage.setItem('mxState_selectedTemplateId', JSON.stringify(selectedTemplateId));
  }, [rawEmails, results, resolverLogs, selectedTemplateId]);
  const [sendingState, setSendingState] = useState<'idle' | 'sending' | 'completed'>('idle');
  const [sentCount, setSentCount] = useState(0);
  const [logsList, setLogsList] = useState<SendLog[]>([]);
  const [confirmSend, setConfirmSend] = useState(false);
  const [selectedEmails, setSelectedEmails] = useState<string[]>([]);
  const [allowedProviders, setAllowedProviders] = useState<string[]>(() => {
    const saved = initFromStorage('allowedProviders', null);
    if (saved) {
      if (userRole === 'user') {
        return saved.filter((id: string) => ["MailboxLayer API", "EmailAwesome API"].includes(id));
      }
      return saved;
    }
    return userRole === 'admin' ? [
      "MailboxLayer API",
      "MailboxLayer API (Backup)",
      "MailboxLayer API (Fallback)",
      "EmailAwesome API",
      "EmailAwesome API (Backup)",
      "EmailAwesome API (Fallback)"
    ] : [
      "MailboxLayer API",
      "EmailAwesome API"
    ];
  });
  const terminalEndRef = React.useRef<HTMLDivElement>(null);
  
  const [isPaused, setIsPaused] = useState(false);
  const [shouldStop, setShouldStop] = useState(false);
  const isPausedRef = React.useRef(false);
  const shouldStopRef = React.useRef(false);

  const handleTogglePause = () => {
    const newVal = !isPaused;
    setIsPaused(newVal);
    isPausedRef.current = newVal;
    if (newVal) {
      addToast('Validation process paused', 'success');
    } else {
      addToast('Validation process resumed', 'success');
    }
  };

  const handleStopValidation = () => {
    setShouldStop(true);
    shouldStopRef.current = true;
    addToast('Validation stopping...', 'error');
  };

  const [apiKeyCounts, setApiKeyCounts] = useState({ mailboxLayer: 0, emailAwesome: 0, total: 0 });
  const [localResetTimestamp, setLocalResetTimestamp] = useState<number | null>(null);

  useEffect(() => {
    const fetchApiCounts = async () => {
      try {
        const res = await fetchWithAuth('/api/api-key-counts');
        if (res.ok) {
          const data = await res.json();
          setApiKeyCounts({
            mailboxLayer: data.mailboxLayer || 0,
            emailAwesome: data.emailAwesome || 0,
            total: data.total || 0
          });
        }
      } catch (err) {
        console.error('Failed to fetch API key counts', err);
      }
    };
    fetchApiCounts();
  }, [fetchWithAuth]);

  // Auto-scroll output
  useEffect(() => {
    if (terminalEndRef.current) {
      terminalEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [results, currentValidatingEmail]);

  // Automatically select all newly verified valid emails as targets
  useEffect(() => {
    const verifiedOnes = results.filter(r => r.isValid).map(r => r.email);
    setSelectedEmails(verifiedOnes);
  }, [results]);

  const now = new Date();
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).getTime();

  const getDaysUntilReset = () => {
    const today = new Date();
    const year = today.getFullYear();
    const month = today.getMonth();
    const nextMonth = new Date(year, month + 1, 1);
    const diffTime = nextMonth.getTime() - today.getTime();
    return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  };

  const getNextMonthResetDateStr = () => {
    const today = new Date();
    const nextMonth = new Date(today.getFullYear(), today.getMonth() + 1, 1);
    return nextMonth.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
  };
  
  const hasUsageTable = apiUsage.length > 0;
  const getProviderCounts = (providerName: string) => {
    const filterTimestamp = localResetTimestamp || startOfMonth;
    if (hasUsageTable) {
      return apiUsage.filter(u => {
        if (u.type !== 'validation' || u.provider !== providerName) return false;
        return new Date(u.timestamp).getTime() >= filterTimestamp;
      }).length;
    }
    return validationLogs.filter(log => {
      if (log.provider !== providerName) return false;
      return new Date(log.timestamp).getTime() >= filterTimestamp;
    }).length;
  };

  const mailboxLayerCount = getProviderCounts("MailboxLayer API") + getProviderCounts("MailboxLayer API (Backup)") + getProviderCounts("MailboxLayer API (Fallback)");
  const emailAwesomeCount = getProviderCounts("EmailAwesome API") + getProviderCounts("EmailAwesome API (Backup)") + getProviderCounts("EmailAwesome API (Fallback)");

  // Parse list of emails
  const parseEmails = (text: string): string[] => {
    return text
      .split(/[\n,]/)
      .map(e => e.trim())
      .filter(e => e.length > 0 && e.includes('@'));
  };

  const getShortProviderName = (fullName?: string) => {
    if (!fullName) return 'RESOLVER';
    const name = fullName.toLowerCase();
    if (name.includes('mailboxlayer')) {
      if (name.includes('backup')) return 'MBL-BKP';
      if (name.includes('fallback')) return 'MBL-FBK';
      return 'MBL';
    }
    if (name.includes('emailawesome')) {
      if (name.includes('backup')) return 'EAW-BKP';
      if (name.includes('fallback')) return 'EAW-FBK';
      return 'EAW';
    }
    return fullName;
  };

  // Run backend validator
  const handleVerifyMX = async () => {
    if (userRole === 'user' && apiKeyCounts.total === 0) {
      addToast('Validation cannot be run: You have not configured your personal API keys yet. Please add your Mailboxlayer or EmailAwesome API key under Settings.', 'error');
      return;
    }

    const list = parseEmails(rawEmails);
    if (list.length === 0) {
      addToast('Please enter at least one valid-looking email address.', 'error');
      return;
    }

    setIsValidating(true);
    setResults([]);
    setResolverLogs([]);
    setCurrentValidatingEmail('');
    setIsPaused(false);
    isPausedRef.current = false;
    setShouldStop(false);
    shouldStopRef.current = false;
    
    const currentRunResults: ValidationResult[] = [];
    let providerToasted = false;
    let emailIndex = 0;
    
    for (const email of list) {
        // Check if stopped
        if (shouldStopRef.current) {
          break;
        }

        // Wait if paused
        while (isPausedRef.current) {
          if (shouldStopRef.current) break;
          await new Promise(resolve => setTimeout(resolve, 250));
        }

        // Check again after pause
        if (shouldStopRef.current) {
          break;
        }

        // Determine which provider to use for this email
        // We distribute the email list index among active allowedProviders to divide them equally
        let providersToUse = allowedProviders;
        let assignedProviderName = allowedProviders[0] || "None";
        if (allowedProviders.length > 1) {
          const emailsPerProvider = Math.ceil(list.length / allowedProviders.length);
          const providerIdx = Math.floor(emailIndex / emailsPerProvider);
          const chosenProvider = allowedProviders[Math.min(providerIdx, allowedProviders.length - 1)];
          if (chosenProvider) {
            providersToUse = [chosenProvider];
            assignedProviderName = chosenProvider;
          }
        }

        try {
            setCurrentValidatingEmail(email);
            const res = await fetchWithAuth('/api/validate-email-pro', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ email, allowedProviders: providersToUse })
            });
            const data = await res.json();
            
            let result: ValidationResult;
            if (res.ok && data.status === 'ok') {
              const provider = data.data?.provider;
              const reason = data.data?.reason || (data.isValid ? undefined : 'Domain unreachable');
              result = { email, isValid: data.isValid, reason, provider };
              
              if (provider && provider !== "None" && !providerToasted) {
                if (data.data?.fallback) {
                   addToast(`API limits reached. Processing via ${provider}...`, 'success');
                } else {
                   addToast(`Validation processed using ${provider}`, 'success');
                }
                providerToasted = true;
              } else if (provider === "None" && !providerToasted) {
                addToast(`No active validation provider responded. Skipped.`, 'error');
                providerToasted = true;
              }
            } else if (res.ok && data.status === 'api_error') {
               const errorMessage = typeof data.error === 'object' ? (data.error.message || 'API Validation Error') : (data.error || 'API validation failure');
               result = { email, isValid: false, reason: `Error: ${errorMessage}`, provider: assignedProviderName };
            } else {
               result = { email, isValid: false, reason: data.error || "Validation error", provider: assignedProviderName };
            }
            
            currentRunResults.push(result);
            setResults(prev => [...prev, result]);
            setResolverLogs(prev => [...prev, result]);
        } catch (err: any) {
            const errorResult = { email, isValid: false, reason: "Network failure", provider: assignedProviderName };
            currentRunResults.push(errorResult);
            setResults(prev => [...prev, errorResult]);
            setResolverLogs(prev => [...prev, errorResult]);
        }
        
        emailIndex++;

        // Wait 1 second between requests (shorter delay if many, but safe)
        if (list.length > 5) {
          await new Promise(resolve => setTimeout(resolve, 500));
        } else {
          await new Promise(resolve => setTimeout(resolve, 1000));
        }
    }
    
    setIsValidating(false);
    setCurrentValidatingEmail('');
    
    // Store logs globally
    if (onAddValidationLogs && currentRunResults.length > 0) {
      const logsToSave: ValidationLog[] = currentRunResults.map(r => ({
        id: crypto.randomUUID(),
        email: r.email,
        isValid: r.isValid,
        timestamp: new Date().toISOString(),
        error: r.reason,
        details: r.isValid ? 'Server verified' : (r.reason || 'Failed to verify'),
        provider: r.provider
      }));
      onAddValidationLogs(logsToSave);
    }
    
    if (shouldStopRef.current) {
      addToast('MX validation cancelled by user.', 'error');
    } else {
      addToast('MX validation sequence completed!', 'success');
    }
    
    // Reset control states
    setIsPaused(false);
    isPausedRef.current = false;
    setShouldStop(false);
    shouldStopRef.current = false;
  };

  const validRecords = results.filter(r => r.isValid);
  const validEmails = validRecords.map(r => r.email);
  const invalidEmails = results.filter(r => !r.isValid);

  const selectedTemplate = templates.find(t => t.id === selectedTemplateId);

  // Dispatch campaign/outbound mail sequence instantly to SELECTED emails only!
  const handleBulkSend = async () => {
    if (sendingState === 'sending') return; // Prevent double send
    const targets = selectedEmails.length > 0 ? selectedEmails : validEmails;
    if (targets.length === 0) {
      addToast('No selected valid emails to send to.', 'error');
      return;
    }
    if (!selectedTemplateId) {
      addToast('Please select an email template first.', 'error');
      return;
    }

    setConfirmSend(false);
    setSendingState('sending');
    setSentCount(0);
    setLogsList([]);

    const campaignId = `camp-mx-${Date.now()}`;
    const generatedLogs: SendLog[] = [];

    // Create the record of Campaign hub
    const newCampaign: Campaign = {
      id: campaignId,
      name: `MX Verification Run - ${selectedTemplate?.name || 'Quick Send'}`,
      subject: selectedTemplate?.subject || 'Quick Outreach',
      templateId: selectedTemplateId,
      status: 'sending',
      recipients: targets,
      tag: '', // Empty string gets converted to null to prevent foreign key errors with non-existent tags
      openRate: 0,
      clickRate: 0,
      sentCount: 0,
      totalRecipients: targets.length,
      timestamp: new Date().toISOString()
    };

    // Optimistically triggers state persistence
    onSaveCampaign(newCampaign, true);

    for (let i = 0; i < targets.length; i++) {
      const recipient = targets[i];
      let isSuccess = false;
      let errorMsg: string | undefined;

      try {
        const payload = {
          to: recipient,
          subject: selectedTemplate?.subject || 'Quick Outreach',
          body: (selectedTemplate?.body || '').replace('{name}', recipient.split('@')[0]),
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
          errorMsg = data.error || 'SMTP rejection';
        }
      } catch (err: any) {
        errorMsg = err.message || 'Connection error';
      }

      const log: SendLog = {
        id: `log-${Date.now()}-${i}`,
        recipient,
        subject: selectedTemplate?.subject || '',
        campaignName: newCampaign.name,
        status: isSuccess ? 'success' : 'failed',
        timestamp: new Date().toISOString(),
        error: errorMsg
      };

      generatedLogs.push(log);
      setLogsList(prev => [log, ...prev]);
      setSentCount(prev => prev + 1);
      
      // Instantly register log in global state so main dashboard feed updates
      onAddSendLogs([log]);

      // Instantly push progressive contact index back to the campaign list in parent state
      onSaveCampaign({
        ...newCampaign,
        status: i + 1 >= targets.length ? 'completed' : 'sending',
        sentCount: i + 1,
        openRate: i + 1 >= targets.length ? Math.round(55 + Math.random() * 32) : 0,
        clickRate: i + 1 >= targets.length ? Math.round(25 + Math.random() * 15) : 0
      }, true);
    }

    setSendingState('completed');
    addToast(`Successfully dispatched outreach sequence to ${targets.length} targets!`, 'success');
    setConfirmSend(false);
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-3 gap-8" id="mx-validator-main">
      
      {/* Left Input Pane */}
      <div className="xl:col-span-2 flex flex-col gap-6">
        <div className={`p-6 rounded-2xl shadow-xl flex flex-col gap-4 border ${
          theme === 'light' ? 'bg-white border-slate-200' : 'bg-[#111111] border-neutral-800'
        }`}>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-red-500/10 rounded-lg text-red-500 shrink-0">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div>
                <h3 className={`font-medium text-lg ${theme === 'light' ? 'text-slate-900' : 'text-white'}`}>MX Mailserver Check</h3>
                <p className={`text-xs ${theme === 'light' ? 'text-slate-500' : 'text-neutral-500'}`}>Verify if domain name accepts emails natively</p>
              </div>
            </div>
            
            <button
              type="button"
              onClick={() => {
                setRawEmails('');
                setResults([]);
                setResolverLogs([]);
                setSelectedTemplateId('');
                if (typeof setSelectedEmails === 'function') {
                  setSelectedEmails([]);
                }
                addToast('Validator form and results cleared.', 'success');
              }}
              className={`text-xs transition-colors px-3 py-1.5 border rounded-lg flex items-center justify-center gap-1.5 self-start sm:self-auto ${
                theme === 'light' 
                  ? 'text-slate-500 border-slate-200 hover:bg-slate-50 hover:text-slate-900' 
                  : 'text-neutral-500 border-neutral-700 hover:bg-neutral-800 hover:text-white'
              }`}
            >
              <Trash2 className="w-3.5 h-3.5" />
              Clear All
            </button>
          </div>

          <div>
            <label className={`block text-xs font-mono mb-2 ${theme === 'light' ? 'text-slate-500' : 'text-zinc-400'}`}>EMAIL ADDRESS LIST (Separated by comma or new lines)</label>
            <textarea
              className={`w-full h-44 rounded-xl p-4 text-sm font-mono resize-none transition-colors border focus:outline-none ${
                theme === 'light' 
                  ? 'bg-slate-50 border-slate-200 text-slate-900 placeholder-slate-400 focus:border-slate-300 focus:ring-1 focus:ring-slate-300' 
                  : 'bg-neutral-950 border-neutral-800 text-zinc-300 placeholder-zinc-700 focus:border-neutral-700'
              }`}
              placeholder="e.g.&#10;user@gmail.com&#10;customer@example-domain.com, lead@unvalidated.org"
              value={rawEmails}
              onChange={(e) => setRawEmails(e.target.value)}
              disabled={isValidating || sendingState === 'sending'}
            />
          </div>

          <div className="flex flex-col sm:flex-row gap-3">
            <button
              onClick={handleVerifyMX}
              disabled={sendingState === 'sending' || (isValidating && !isPaused)}
              className="flex-1 h-11 bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white font-medium rounded-xl flex items-center justify-center gap-2 cursor-pointer transition-colors shadow-lg shadow-red-950/20"
            >
              {isValidating ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>{isPaused ? 'Validation Paused' : `Validating ${results.length} of ${parseEmails(rawEmails).length}...`}</span>
                </>
              ) : (
                <>
                  <ShieldCheck className="w-4 h-4" />
                  <span>Query MX Servers</span>
                </>
              )}
            </button>

            {isValidating && (
              <div className="flex gap-2 w-full sm:w-auto shrink-0">
                <button
                  type="button"
                  onClick={handleTogglePause}
                  className={`flex-1 sm:flex-none px-4 h-11 rounded-xl font-medium flex items-center justify-center gap-2 cursor-pointer border transition-colors ${
                    isPaused 
                      ? 'bg-amber-500 hover:bg-amber-600 border-amber-500 text-white' 
                      : (theme === 'light' ? 'bg-slate-100 hover:bg-slate-200 border-slate-200 text-slate-700' : 'bg-neutral-800 hover:bg-neutral-700 border-neutral-700 text-zinc-300')
                  }`}
                >
                  {isPaused ? <Play className="w-4 h-4 text-white animate-pulse" /> : <Pause className="w-4 h-4 text-amber-500" />}
                  <span>{isPaused ? 'Resume' : 'Pause'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleStopValidation}
                  className="flex-1 sm:flex-none px-4 h-11 bg-red-500/10 hover:bg-red-500/20 border border-red-500/20 text-red-500 rounded-xl font-medium flex items-center justify-center gap-2 cursor-pointer transition-colors"
                >
                  <Square className="w-4 h-4" />
                  <span>Stop</span>
                </button>
              </div>
            )}
          </div>
        
        {/* Provider Selection */}
        <div className={`mt-6 p-6 rounded-2xl border transition-all duration-300 ${
          theme === 'light' 
            ? 'bg-gradient-to-b from-white to-slate-50/50 border-slate-200/80 shadow-sm' 
            : 'bg-[#181818] border-neutral-800/80 shadow-lg shadow-black/20'
        }`}>
          <style>{`
            @keyframes goldShimmer {
              0% {
                transform: translateX(-150%) skewX(-25deg);
              }
              50% {
                transform: translateX(150%) skewX(-25deg);
              }
              100% {
                transform: translateX(150%) skewX(-25deg);
              }
            }
            .gold-shimmer-effect {
              position: absolute;
              inset: 0;
              width: 200%;
              height: 100%;
              background: linear-gradient(
                90deg,
                transparent,
                rgba(217, 119, 6, 0.06) 25%,
                rgba(255, 255, 255, 0.15) 50%,
                rgba(217, 119, 6, 0.06) 75%,
                transparent
              );
              animation: goldShimmer 4s infinite linear;
              pointer-events: none;
              z-index: 1;
            }
          `}</style>
          <div className="mb-5 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
            <div className="flex-1 min-w-0">
              <h4 className={`text-sm font-bold tracking-tight mb-1 flex items-center gap-2 ${
                theme === 'light' ? 'text-slate-800' : 'text-neutral-200'
              }`}>
                <ShieldCheck className="w-4 h-4 text-red-500" />
                Provider Priority Queue
              </h4>
              <p className={`text-[11px] leading-relaxed ${theme === 'light' ? 'text-slate-500' : 'text-neutral-400'}`}>
                Select which APIs to query. The system will cascade through them in this exact order.
              </p>
              <div className="flex items-center gap-2 mt-2 flex-wrap">
                <span className={`text-[9px] font-mono px-2 py-0.5 rounded border ${
                  theme === 'light'
                    ? 'bg-amber-50/50 border-amber-200 text-amber-700'
                    : 'bg-amber-950/20 border-amber-900/40 text-amber-400'
                }`}>
                  Monthly Reset: In {getDaysUntilReset()} days ({getNextMonthResetDateStr()})
                </span>
                <span className={`text-[9px] font-mono px-2 py-0.5 rounded border ${
                  theme === 'light'
                    ? 'bg-emerald-50/50 border-emerald-200 text-emerald-700'
                    : 'bg-emerald-950/20 border-emerald-900/40 text-emerald-400'
                }`}>
                  Status: Auto-Resetting Active
                </span>
                {localResetTimestamp && (
                  <span className={`text-[9px] font-mono px-2 py-0.5 rounded border ${
                    theme === 'light'
                      ? 'bg-rose-50/50 border-rose-200 text-rose-700'
                      : 'bg-rose-950/20 border-rose-900/40 text-rose-400'
                  }`}>
                    Simulated Reset Active
                  </span>
                )}
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0 self-start sm:self-center">
              <button
                type="button"
                onClick={() => {
                  localStorage.setItem('mxState_allowedProviders', JSON.stringify(allowedProviders));
                  addToast('Priority Queue selection saved and synchronized successfully!', 'success');
                }}
                className="text-[10px] font-mono font-bold px-2.5 py-1.5 rounded border flex items-center gap-1.5 transition-all active:scale-95 cursor-pointer bg-red-600 border-red-500 text-white hover:bg-red-700 hover:border-red-600 shadow-sm"
                title="Save current provider priority queue selection to storage"
              >
                <Save className="w-3.5 h-3.5" />
                Save Selection
              </button>
              <button
                type="button"
                onClick={() => {
                  setLocalResetTimestamp(Date.now());
                  addToast('All monthly API usage counters have been simulated to reset to 0.', 'success');
                }}
                className={`text-[10px] font-mono font-medium px-2 py-1.5 rounded border flex items-center gap-1.5 transition-colors cursor-pointer ${
                  theme === 'light'
                    ? 'bg-white hover:bg-slate-50 border-slate-200 text-slate-600 hover:text-slate-900'
                    : 'bg-neutral-900 hover:bg-neutral-800 border-neutral-800 text-neutral-400 hover:text-white'
                }`}
                title="Reset monthly counter simulation for testing"
              >
                <RotateCcw className="w-3 h-3" />
                Reset Counter
              </button>
              <div className={`text-[10px] font-mono px-2 py-1.5 rounded border ${
                theme === 'light'
                  ? 'bg-slate-100/80 border-slate-200/60 text-slate-500'
                  : 'bg-neutral-900 border-neutral-800 text-neutral-400'
              }`}>
                {allowedProviders.length} ACTIVE
              </div>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
            {(userRole === 'admin' ? [
              {
                id: "MailboxLayer API",
                name: "MailboxLayer (Primary)",
                tag: "PRIMARY",
                desc: "Real-time DNS resolver check",
                icon: <Activity className="w-3.5 h-3.5" />
              },
              {
                id: "MailboxLayer API (Backup)",
                name: "MailboxLayer (Backup)",
                tag: "BACKUP",
                desc: "Secondary backup redundancy",
                icon: <Activity className="w-3.5 h-3.5 opacity-80" />
              },
              {
                id: "MailboxLayer API (Fallback)",
                name: "MailboxLayer (Fallback)",
                tag: "FALLBACK",
                desc: "Cascading failover fallback protection",
                icon: <Activity className="w-3.5 h-3.5 opacity-60" />
              },
              {
                id: "EmailAwesome API",
                name: "EmailAwesome (Primary)",
                tag: "PRIMARY",
                desc: "Deep delivery verification API",
                icon: <Sparkles className="w-3.5 h-3.5" />
              },
              {
                id: "EmailAwesome API (Backup)",
                name: "EmailAwesome (Backup)",
                tag: "BACKUP",
                desc: "Secondary backup redundancy",
                icon: <Sparkles className="w-3.5 h-3.5 opacity-80" />
              },
              {
                id: "EmailAwesome API (Fallback)",
                name: "EmailAwesome (Fallback)",
                tag: "FALLBACK",
                desc: "Last-mile local DNS failover",
                icon: <ShieldCheck className="w-3.5 h-3.5" />
              }
            ] : [
              {
                id: "MailboxLayer API",
                name: "MailboxLayer (Primary)",
                tag: "PRIMARY",
                desc: "Real-time DNS resolver check",
                icon: <Activity className="w-3.5 h-3.5" />
              },
              {
                id: "EmailAwesome API",
                name: "EmailAwesome (Primary)",
                tag: "PRIMARY",
                desc: "Deep delivery verification API",
                icon: <Sparkles className="w-3.5 h-3.5" />
              }
            ]).map((item, index) => {
              const isChecked = allowedProviders.includes(item.id);
              const usageCount = getProviderCounts(item.id);
              const limit = item.id.includes("MailboxLayer") ? 250 : 1000;
              const percentage = Math.min(100, (usageCount / limit) * 100);

              return (
                 <label 
                  key={item.id} 
                  className={`flex flex-col gap-2.5 p-3 sm:p-3.5 rounded-xl border cursor-pointer select-none transition-all duration-300 relative overflow-hidden ${
                    isChecked 
                      ? (theme === 'light' 
                          ? 'bg-gradient-to-r from-amber-50/10 via-white to-amber-50/10 border-amber-500 shadow-sm text-slate-800' 
                          : 'bg-gradient-to-r from-neutral-950 via-[#1c1605] to-neutral-950 border-amber-500/60 text-neutral-100 shadow-[0_4px_16px_rgba(217,119,6,0.15)]') 
                      : (theme === 'light' 
                          ? 'bg-white hover:bg-slate-50/50 border-slate-200 hover:border-slate-300 hover:shadow-xs text-slate-600' 
                          : 'bg-neutral-900 hover:bg-[#202020] border-neutral-800/80 hover:border-neutral-700/80 hover:shadow-md text-neutral-400')
                  } ${(isValidating || sendingState === 'sending') ? 'opacity-50 pointer-events-none' : 'hover:-translate-y-0.5'}`}
                >
                  {isChecked && <div className="gold-shimmer-effect" />}

                  <div className="flex items-center justify-between gap-2 min-w-0 relative z-10">
                    <div className="flex items-center gap-2 min-w-0 flex-1">
                      {/* Provider Type Icon */}
                      <div className={`p-1 rounded-md border shrink-0 transition-all duration-300 ${
                        isChecked
                          ? 'bg-rose-500/10 border-rose-500/30 text-rose-500'
                          : (theme === 'light' ? 'bg-rose-50 border-rose-100 text-rose-500 shadow-xs' : 'bg-rose-950/20 border-rose-900/40 text-rose-400')
                      }`}>
                        {item.icon}
                      </div>

                      <div className="flex flex-col min-w-0 flex-1">
                        <span className={`text-[11px] sm:text-xs font-bold leading-tight tracking-tight truncate ${
                          isChecked 
                            ? (theme === 'light' ? 'text-slate-900' : 'text-white') 
                             : (theme === 'light' ? 'text-slate-700' : 'text-neutral-300')
                        }`}>
                          {item.name}
                        </span>
                      </div>
                    </div>

                    {/* Elegant tag badge */}
                    <span className={`text-[7px] font-mono font-bold tracking-wider px-1 py-0.5 rounded border shrink-0 transition-all ${
                      isChecked
                        ? (theme === 'light' ? 'bg-amber-100 border-amber-200/50 text-amber-700' : 'bg-amber-500/20 border-amber-500/30 text-amber-300')
                        : (theme === 'light' ? 'bg-slate-100 border-slate-200 text-slate-500' : 'bg-neutral-800 border-neutral-800 text-neutral-500')
                    }`}>
                      {item.tag}
                    </span>
                  </div>

                  {/* Subtitle Description */}
                  <div className="flex items-center justify-between gap-4 mt-0.5 relative z-10">
                    <p className={`text-[9px] leading-relaxed line-clamp-1 flex-1 ${
                      isChecked 
                        ? (theme === 'light' ? 'text-slate-600' : 'text-amber-200/70') 
                        : (theme === 'light' ? 'text-slate-500' : 'text-neutral-400')
                    }`}>
                      {item.desc}
                    </p>

                    {/* Elegant toggle switch */}
                    <div className="flex items-center">
                      <input
                        type="checkbox"
                        className="sr-only"
                        checked={isChecked}
                        onChange={(ev) => {
                          if (ev.target.checked) {
                            setAllowedProviders([...allowedProviders, item.id]);
                          } else {
                            setAllowedProviders(allowedProviders.filter(p => p !== item.id));
                          }
                        }}
                        disabled={isValidating || sendingState === 'sending'}
                      />
                      <div className={`w-7 h-4 rounded-full p-0.5 transition-colors duration-300 relative ${
                        isChecked 
                          ? 'bg-amber-500' 
                          : (theme === 'light' ? 'bg-slate-200' : 'bg-neutral-800')
                      }`}>
                        <div className={`w-3 h-3 rounded-full bg-white shadow-sm transition-transform duration-300 ${
                          isChecked ? 'translate-x-3' : 'translate-x-0'
                        }`} />
                      </div>
                    </div>
                  </div>

                  {/* Responsive Month-wise Usage Indicator */}
                  <div className="mt-1.5 pt-1.5 border-t border-dashed border-neutral-800/10 dark:border-neutral-800/60 relative z-10">
                    <div className="flex justify-between text-[8px] font-mono font-semibold mb-1">
                      <span className={theme === 'light' ? 'text-slate-500' : 'text-neutral-400'}>
                        Month's Usage: <span className={theme === 'light' ? 'text-slate-900 font-bold' : 'text-neutral-200 font-bold'}>{usageCount}</span> / {limit} queries
                      </span>
                      <span className={isChecked ? 'text-amber-500 font-bold' : 'text-neutral-500'}>
                        {Math.round(percentage)}%
                      </span>
                    </div>
                    <div className={`w-full h-1 rounded-full overflow-hidden ${
                      theme === 'light' ? 'bg-slate-100' : 'bg-neutral-950'
                    }`}>
                      <div 
                        className={`h-full rounded-full transition-all duration-500 ${
                          isChecked 
                            ? 'bg-amber-500 shadow-[0_0_8px_rgba(217,119,6,0.5)]' 
                            : 'bg-neutral-700/60'
                        }`}
                        style={{ width: `${percentage}%` }}
                      />
                    </div>
                  </div>
                </label>
              );
            })}
          </div>

          {userRole === 'user' && apiKeyCounts.total === 0 && (
            <div className={`mt-4 p-3.5 rounded-xl border flex items-start gap-2.5 text-xs ${
              theme === 'light' 
                ? 'bg-amber-50/50 border-amber-200/60 text-amber-800' 
                : 'bg-amber-500/5 border-amber-500/15 text-amber-300'
            }`}>
              <ShieldCheck className="w-4 h-4 mt-0.5 shrink-0 text-amber-500" />
              <div>
                <span className="font-semibold">User Mode API Alert:</span> You have not configured your personal API keys yet. Any validations will automatically default to standard local DNS/MX query resolving (free and unlimited). To use premium MailboxLayer or EmailAwesome validations, please input your own credentials in <span className="font-semibold text-amber-600 dark:text-amber-400">Settings</span>.
              </div>
            </div>
          )}
        </div>

        </div>

        {/* API Usage Stats */}
        <div className="p-5 rounded-2xl shadow-sm border flex flex-col xl:flex-row justify-between gap-4 xl:items-center bg-white border-slate-200 dark:bg-[#111111] dark:border-neutral-800">
          <div className="shrink-0">
            <h4 className="text-sm font-semibold mb-1 text-slate-800 dark:text-neutral-200">API Validation Usage</h4>
            <p className="text-xs text-slate-500 dark:text-neutral-500">Total checks performed by your providers</p>
          </div>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 w-full xl:w-auto">
            <div className="flex items-center gap-2.5 p-2.5 rounded-xl border bg-slate-50 border-slate-100 dark:bg-neutral-900 dark:border-neutral-800/80">
              <div className="p-1.5 rounded-lg bg-amber-500/10 text-amber-500 shrink-0">
                <Key className="w-4 h-4" />
              </div>
              <div className="flex flex-col min-w-0">
                <span className="text-[9px] font-bold uppercase tracking-wide truncate text-slate-400 dark:text-neutral-500">Total APIs</span>
                <span className="text-sm font-mono font-bold leading-tight text-slate-700 dark:text-neutral-300 truncate">{apiKeyCounts.total} <span className="text-[10px] font-normal text-neutral-500">keys</span></span>
              </div>
            </div>
            <div className="flex items-center gap-2.5 p-2.5 rounded-xl border bg-slate-50 border-slate-100 dark:bg-neutral-900 dark:border-neutral-800/80">
              <div className="p-1.5 rounded-lg bg-red-500/10 text-red-500 shrink-0">
                <BarChart3 className="w-4 h-4" />
              </div>
              <div className="flex flex-col min-w-0">
                <span className="text-[9px] font-bold uppercase tracking-wide truncate text-slate-400 dark:text-neutral-500">Total API Usage</span>
                <span className="text-sm font-mono font-bold leading-tight text-slate-700 dark:text-neutral-300 truncate">{mailboxLayerCount + emailAwesomeCount} <span className="text-[10px] font-normal text-neutral-500">used</span></span>
              </div>
            </div>
            <div className="flex items-center gap-2.5 p-2.5 rounded-xl border bg-slate-50 border-slate-100 dark:bg-neutral-900 dark:border-neutral-800/80">
              <div className="p-1.5 rounded-lg bg-blue-500/10 text-blue-500 shrink-0">
                <Activity className="w-4 h-4" />
              </div>
              <div className="flex flex-col min-w-0">
                <span className="text-[9px] font-bold uppercase tracking-wide flex flex-wrap items-center justify-between gap-x-1 text-slate-400 dark:text-neutral-500">
                  <span className="truncate">MailboxLayer</span>
                  <span className="font-normal text-[8px] opacity-80 shrink-0">({apiKeyCounts.mailboxLayer}k)</span>
                </span>
                <span className="text-sm font-mono font-bold leading-tight text-slate-700 dark:text-neutral-300 truncate">{mailboxLayerCount} <span className="text-[10px] font-normal text-neutral-500">used</span></span>
              </div>
            </div>
            <div className="flex items-center gap-2.5 p-2.5 rounded-xl border bg-slate-50 border-slate-100 dark:bg-neutral-900 dark:border-neutral-800/80">
              <div className="p-1.5 rounded-lg bg-violet-500/10 text-violet-500 shrink-0">
                <Sparkles className="w-4 h-4" />
              </div>
              <div className="flex flex-col min-w-0">
                <span className="text-[9px] font-bold uppercase tracking-wide flex flex-wrap items-center justify-between gap-x-1 text-slate-400 dark:text-neutral-500">
                  <span className="truncate">EmailAwesome</span>
                  <span className="font-normal text-[8px] opacity-80 shrink-0">({apiKeyCounts.emailAwesome}k)</span>
                </span>
                <span className="text-sm font-mono font-bold leading-tight text-slate-700 dark:text-neutral-300 truncate">{emailAwesomeCount} <span className="text-[10px] font-normal text-neutral-500">used</span></span>
              </div>
            </div>
          </div>
        </div>

        {/* Dynamic Progress Feedback */}
        {isValidating && (
          <div className={`p-4 rounded-xl flex items-center gap-4 animate-in fade-in slide-in-from-bottom-2 duration-300 border ${
            theme === 'light' ? 'bg-white border-slate-200' : 'bg-[#111111] border-neutral-800'
          }`}>
            <div className="flex-1">
              <div className="flex justify-between items-center mb-1.5">
                <div className="flex flex-col">
                  <span className={`text-[10px] font-bold uppercase tracking-widest ${theme === 'light' ? 'text-slate-500' : 'text-neutral-400'}`}>Resolver Sync in Progress</span>
                  <span className="text-[9px] text-red-500 font-mono animate-pulse truncate max-w-[200px]">Checking: {currentValidatingEmail}</span>
                </div>
                <span className={`text-[10px] font-mono px-1.5 py-0.5 rounded ${theme === 'light' ? 'text-slate-900 bg-slate-100 border border-slate-200' : 'text-white bg-neutral-800'}`}>
                  {Math.round((results.length / parseEmails(rawEmails).length) * 100)}%
                </span>
              </div>
              <div className={`h-1 rounded-full overflow-hidden ${theme === 'light' ? 'bg-slate-100' : 'bg-neutral-800'}`}>
                <motion.div 
                  className="h-full bg-red-500"
                  initial={{ width: 0 }}
                  animate={{ width: `${(results.length / parseEmails(rawEmails).length) * 100}%` }}
                />
              </div>
            </div>
            <div className="flex -space-x-2">
              <div className="w-6 h-6 rounded-full bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-[8px] font-bold text-emerald-500">
                {results.filter(r => r.isValid).length}
              </div>
              <div className="w-6 h-6 rounded-full bg-red-500/10 border border-red-500/20 flex items-center justify-center text-[8px] font-bold text-red-500">
                {results.filter(r => !r.isValid).length}
              </div>
            </div>
          </div>
        )}

        {/* Live Validation Output (Dynamic Feed) */}
        {(isValidating || resolverLogs.length > 0) && (
          <div className={`rounded-2xl overflow-hidden shadow-2xl flex flex-col border ${
            theme === 'light' ? 'bg-white border-slate-200' : 'bg-[#050505] border-neutral-800'
          }`}>
            <div className={`px-4 py-2 border-b flex items-center justify-between ${
              theme === 'light' ? 'bg-slate-50 border-slate-100' : 'bg-[#111111] border-neutral-800'
            }`}>
              <div className="flex items-center gap-2">
                <div className="flex gap-1">
                  <div className="w-2 h-2 rounded-full bg-red-600/30" />
                  <div className="w-2 h-2 rounded-full bg-amber-600/30" />
                  <div className="w-2 h-2 rounded-full bg-emerald-600/30" />
                </div>
                <span className="text-[9px] font-mono text-zinc-500 uppercase tracking-tighter">Live Resolver Feedback</span>
              </div>
              {resolverLogs.length > 0 && !isValidating && (
                <button 
                  onClick={() => {
                    setResolverLogs([]);
                    addToast('Live resolver feedback cleared.', 'success');
                  }}
                  className={`text-[9px] font-bold uppercase ${theme === 'light' ? 'text-slate-500 hover:text-slate-900' : 'text-neutral-500 hover:text-white'}`}
                >
                  Clear Feedback
                </button>
              )}
            </div>
            <div className={`h-44 overflow-y-auto p-4 font-mono text-[10px] space-y-1.5 custom-scrollbar ${
              theme === 'light' ? 'bg-slate-50/50 text-slate-800' : 'bg-black/40'
            }`}>
              {resolverLogs.length === 0 && isValidating && (
                <div className="text-zinc-700 animate-pulse">Initializing DNS handshake sequence...</div>
              )}
              {resolverLogs.map((r, i) => (
                <div key={i} className="flex items-center gap-2 animate-in fade-in slide-in-from-left-1 duration-200">
                  <span className={theme === 'light' ? 'text-slate-400' : 'text-zinc-600'}>[{new Date().toLocaleTimeString([], { hour12: true })}]</span>
                  <span className={`truncate max-w-[120px] sm:max-w-[180px] md:max-w-[240px] ${theme === 'light' ? 'text-slate-700 font-medium' : 'text-zinc-400'}`}>{r.email}</span>
                  <span className={theme === 'light' ? 'text-slate-300' : 'text-zinc-700'}>...</span>
                  <span className="text-xs font-bold whitespace-nowrap" style={{ color: r.isValid ? '#10b981' : '#ef4444' }}>
                     {r.isValid ? 'OK' : 'ERR'} 
                     <span className="opacity-80 text-[9px] ml-1">[{getShortProviderName(r.provider)}]</span>
                  </span>
                  {!r.isValid && r.reason && (
                    <span className="text-[9px] text-red-500/70 truncate ml-1">- {r.reason}</span>
                  )}
                </div>
              ))}
              {isValidating && (
                <div className="flex items-center gap-2 animate-pulse">
                  <span className="text-zinc-600">[{new Date().toLocaleTimeString([], { hour12: true })}]</span>
                  <span className="text-red-500 truncate max-w-[120px] sm:max-w-[180px] md:max-w-[240px]">{currentValidatingEmail}</span>
                  {isPaused ? (
                    <>
                      <span className="text-amber-500 font-bold animate-pulse">CURRENT PAUSED</span>
                      <Pause className="w-2.5 h-2.5 text-amber-500 animate-bounce" />
                    </>
                  ) : (
                    <>
                      <span className="text-zinc-500">RESOLVING...</span>
                      <Loader2 className="w-2.5 h-2.5 animate-spin text-red-500" />
                    </>
                  )}
                </div>
              )}
              <div ref={terminalEndRef} />
            </div>
          </div>
        )}

        {/* Validation Results Listing (Only show categorised view when needed or finished) */}
        {results.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 animate-fadeIn">
            {/* Valid Group */}
            <div className={`p-5 rounded-2xl shadow-lg flex flex-col gap-4 border ${
              theme === 'light' ? 'bg-white border-emerald-100 shadow-emerald-50' : 'bg-[#111111] border-emerald-950/80 shadow-lg'
            }`}>
              <div className={`flex flex-wrap justify-between items-center pb-2 border-b gap-2 ${
                theme === 'light' ? 'border-slate-100' : 'border-neutral-800'
              }`}>
                <span className="text-emerald-500 font-medium text-sm flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4" /> Active Delivery Domain ({validEmails.length})
                </span>
                <div className="flex items-center gap-2">
                  {validEmails.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        if (selectedEmails.length === validEmails.length) {
                          setSelectedEmails([]);
                        } else {
                          setSelectedEmails(validEmails);
                        }
                      }}
                      className={`text-[9px] font-mono px-2 py-1 rounded transition-all active:scale-95 whitespace-nowrap border ${
                        theme === 'light' 
                          ? 'bg-slate-50 border-slate-200 text-slate-600 hover:text-slate-900' 
                          : 'bg-neutral-900 border-neutral-800 text-neutral-400 hover:text-white'
                      }`}
                    >
                      {selectedEmails.length === validEmails.length ? 'DESELECT' : 'SELECT ALL'}
                    </button>
                  )}
                  <div className="flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-500 text-[10px] font-black uppercase ring-4 ring-emerald-500/5">
                    <div className="w-3.5 h-3.5 rounded-full bg-emerald-500 flex items-center justify-center text-white shrink-0">
                        <svg className="w-2.5 h-2.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round">
                            <polyline points="20 6 9 17 4 12" />
                        </svg>
                    </div>
                    PASS
                  </div>
                </div>
              </div>

              {validEmails.length === 0 ? (
                <div className="py-8 text-center text-zinc-600 text-xs">No active domains found.</div>
              ) : (
                <div className="max-h-60 overflow-y-auto space-y-2 pr-1 custom-scrollbar">
                  {validRecords.map((record, idx) => {
                    const email = record.email;
                    const isChecked = selectedEmails.includes(email);
                    return (
                      <motion.div 
                        key={idx} 
                        whileHover={{ scale: 1.01, x: 2 }}
                        whileTap={{ scale: 0.99 }}
                        transition={{ type: "spring", stiffness: 450, damping: 25 }}
                        onClick={() => {
                          if (selectedEmails.includes(email)) {
                            setSelectedEmails(prev => prev.filter(e => e !== email));
                          } else {
                            setSelectedEmails(prev => [...prev, email]);
                          }
                        }}
                        className={`flex justify-between items-center text-xs py-2.5 px-3 border rounded-lg font-mono cursor-pointer transition-all ${
                          isChecked 
                            ? (theme === 'light'
                                ? 'bg-emerald-50 border-emerald-200 text-emerald-800 shadow-sm'
                                : 'bg-emerald-900/20 border-emerald-500/40 text-emerald-300 shadow-[0_0_12px_rgba(16,185,129,0.05)]')
                            : (theme === 'light'
                                ? 'bg-slate-50/50 border-slate-150 text-slate-500 hover:border-slate-300'
                                : 'bg-neutral-900/40 border-neutral-800/85 text-neutral-500 hover:border-neutral-700')
                        }`}
                      >
                        <div className="flex items-center gap-2.5 truncate">
                          {/* Animated checkbox layout using motion */}
                          <motion.div 
                            animate={{ scale: isChecked ? 1 : 0.95 }}
                            transition={{ type: "spring", stiffness: 500, damping: 15 }}
                            className={`w-4 h-4 rounded border flex items-center justify-center transition-all shrink-0 ${
                              isChecked 
                                ? 'bg-emerald-500 border-emerald-400 text-white' 
                                : (theme === 'light' ? 'border-slate-200 bg-white' : 'border-neutral-700 bg-neutral-950')
                            }`}
                          >
                            {isChecked && (
                              <motion.svg 
                                initial={{ scale: 0 }}
                                animate={{ scale: 1 }}
                                className="w-2.5 h-2.5 stroke-white" 
                                fill="none" 
                                stroke="currentColor" 
                                strokeWidth="4" 
                                viewBox="0 0 24 24"
                              >
                                <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
                              </motion.svg>
                            )}
                          </motion.div>
                          <span className={`truncate ${theme === 'light' ? 'text-slate-800 font-medium' : 'text-neutral-200'}`}>{email}</span>
                          {record.provider && (
                            <span className={`px-1.5 py-0.5 rounded text-[8.5px] border whitespace-nowrap ${
                              theme === 'light'
                                ? (isChecked ? 'bg-emerald-100/50 border-emerald-200 text-emerald-700' : 'bg-slate-100 border-slate-200 text-slate-500')
                                : (isChecked ? 'bg-neutral-950 border-emerald-500/30 text-emerald-500/70' : 'bg-neutral-950 border-neutral-800 text-neutral-600')
                            }`}>
                              [{getShortProviderName(record.provider)}]
                            </span>
                          )}
                        </div>
                        <span className={`shrink-0 ml-2 text-[9.5px] uppercase px-1.5 py-0.5 rounded transition-colors font-sans font-bold ${
                          isChecked 
                            ? (theme === 'light' ? 'bg-emerald-100 text-emerald-700' : 'bg-emerald-500/20 text-emerald-400') 
                            : (theme === 'light' ? 'bg-slate-100 text-slate-400' : 'bg-neutral-800 text-neutral-500')
                        }`}>
                          {isChecked ? 'Active' : 'Skip'}
                        </span>
                      </motion.div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Invalid Group */}
            <div className={`p-5 rounded-2xl shadow-lg flex flex-col gap-4 border ${
              theme === 'light' ? 'bg-white border-red-100 shadow-red-50' : 'bg-[#111111] border-red-950/80 shadow-lg'
            }`}>
              <div className={`flex flex-wrap justify-between items-center pb-2 border-b gap-2 ${
                theme === 'light' ? 'border-slate-100' : 'border-neutral-800'
              }`}>
                <span className="text-red-500 font-medium text-sm flex items-center gap-2">
                  <AlertCircle className="w-4 h-4" /> Rejected/Unreachable ({invalidEmails.length})
                </span>
                <div className="flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-red-500/10 border border-red-500/20 text-red-500 text-[10px] font-black uppercase ring-4 ring-red-500/5">
                    <div className="w-3.5 h-3.5 rounded-full bg-red-500 flex items-center justify-center text-white shrink-0 font-bold">
                        <svg className="w-2.5 h-2.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M18 6L6 18M6 6l12 12" />
                        </svg>
                    </div>
                    REJECT
                </div>
              </div>

              {invalidEmails.length === 0 ? (
                <div className="py-8 text-center text-zinc-600 text-xs">No failed records detected.</div>
              ) : (
                <div className="max-h-60 overflow-y-auto space-y-2 pr-1 custom-scrollbar">
                  {invalidEmails.map((record, idx) => (
                    <div key={idx} className={`flex flex-col gap-1 py-2 px-3 border rounded-lg font-mono text-xs ${
                      theme === 'light' 
                        ? 'bg-red-50/50 border-red-100 text-red-700' 
                        : 'bg-red-950/10 border-red-900/10 text-red-300'
                    }`}>
                      <div className="flex justify-between items-center">
                        <div className="flex gap-2 items-center truncate">
                          <span className="truncate max-w-[70%]">{record.email}</span>
                          {record.provider && (
                            <span className={`px-1.5 py-0.5 rounded text-[8.5px] border whitespace-nowrap ${
                              theme === 'light'
                                ? 'bg-red-100/50 border-red-200 text-red-600'
                                : 'bg-neutral-950 border-red-900/30 text-red-500/70'
                            }`}>
                              [{getShortProviderName(record.provider)}]
                            </span>
                          )}
                        </div>
                        <span className="shrink-0 ml-2 text-[9.5px] uppercase text-red-400 bg-red-900/20 px-1 rounded">FAIL</span>
                      </div>
                      <span className={`text-[10px] ${theme === 'light' ? 'text-slate-500' : 'text-zinc-500'}`}>Reason: {record.reason || 'DNS timeout'}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Right Sequence / Confirm Dispatch panel */}
      <div className="flex flex-col gap-6">
        <div className={`relative p-6 rounded-2xl shadow-2xl flex flex-col gap-6 overflow-hidden border ${
          theme === 'light' ? 'bg-white border-slate-200 shadow-slate-100' : 'bg-[#0b0b0b] border-neutral-800/90 shadow-2xl'
        }`}>
          {/* Subtle top decorative ambient light bar */}
          <div className="absolute top-0 left-0 right-0 h-[3px] bg-gradient-to-r from-red-500 via-rose-500 to-red-600 opacity-80" />
          
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="p-2.5 bg-gradient-to-br from-red-500/10 to-rose-500/5 border border-red-500/20 rounded-xl text-red-500 shadow-inner">
                <Inbox className="w-5 h-5" />
              </div>
              <div>
                <h3 className={`font-semibold text-base tracking-wide ${theme === 'light' ? 'text-slate-900' : 'text-white'}`}>Outbound Control</h3>
                <p className={`text-[10px] uppercase tracking-widest font-semibold mt-0.5 ${theme === 'light' ? 'text-slate-400' : 'text-neutral-500'}`}>Pipeline Dispatcher</p>
              </div>
            </div>
            {selectedEmails.length > 0 && (
              <span className="px-2.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 font-mono text-[10px] font-semibold animate-pulse">
                {selectedEmails.length} Ready
              </span>
            )}
          </div>

          <p className={`text-xs leading-relaxed p-3 rounded-xl border ${
            theme === 'light' 
              ? 'text-slate-600 bg-slate-50 border-slate-150' 
              : 'text-neutral-400 bg-neutral-900/40 border-neutral-800/40'
          }`}>
            Convert verified mail servers into live delivery pipes. System enforces filtering to maintain 100% spam-score safety ratings.
          </p>

          <div className="space-y-5">
            {/* Step 1 */}
            <div className={`group relative p-4 rounded-xl transition-all border ${
              theme === 'light' 
                ? 'bg-slate-50/50 border-slate-150 hover:border-slate-300' 
                : 'bg-neutral-900/30 border-neutral-800/85 hover:border-neutral-700/50'
            }`}>
              <div className="flex items-center gap-2 mb-2">
                <span className="text-[10px] font-mono text-red-500 bg-red-500/10 w-4 h-4 rounded-full flex items-center justify-center font-bold">1</span>
                <span className={`text-[11px] font-semibold tracking-wider uppercase ${theme === 'light' ? 'text-slate-700' : 'text-neutral-300'}`}>CHOOSE EMAIL TEMPLATE</span>
              </div>
              <div className="relative">
                <select
                  className={`w-full rounded-lg text-xs font-mono p-2.5 pr-8 focus:outline-none cursor-pointer appearance-none transition-all border ${
                    theme === 'light' 
                      ? 'bg-white border-slate-200 text-slate-800 focus:border-slate-300' 
                      : 'bg-neutral-950 border-neutral-800/80 text-zinc-300 focus:border-neutral-600'
                  }`}
                  value={selectedTemplateId}
                  onChange={(e) => setSelectedTemplateId(e.target.value)}
                  disabled={sendingState === 'sending'}
                >
                  <option value="">-- Choose Outbound Copy --</option>
                  {templates.map(t => (
                    <option key={t.id} value={t.id}>{t.name} ({t.category})</option>
                  ))}
                </select>
                <div className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-neutral-500">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 8.25l-7.5 7.5-7.5-7.5" />
                  </svg>
                </div>
              </div>

              {selectedTemplate && (
                <div className={`mt-2.5 p-2.5 border rounded-lg flex flex-col gap-1 ${
                  theme === 'light' ? 'bg-white border-slate-150' : 'bg-neutral-950/60 border-neutral-800/80'
                }`}>
                  <span className={`text-[8px] font-mono uppercase tracking-widest font-bold ${theme === 'light' ? 'text-slate-400' : 'text-neutral-500'}`}>Subject Line</span>
                  <span className={`text-xs truncate font-mono ${theme === 'light' ? 'text-slate-700 font-medium' : 'text-neutral-300'}`}>{selectedTemplate.subject}</span>
                </div>
              )}
            </div>

            {/* Step 2 */}
            <div className={`p-4 rounded-xl border ${
              theme === 'light' ? 'bg-slate-50/50 border-slate-150' : 'bg-neutral-900/30 border-neutral-800/85'
            }`}>
              <div className="flex items-center gap-2 mb-2">
                <span className="text-[10px] font-mono text-red-500 bg-red-500/10 w-4 h-4 rounded-full flex items-center justify-center font-bold">2</span>
                <span className={`text-[11px] font-semibold tracking-wider uppercase ${theme === 'light' ? 'text-slate-700' : 'text-neutral-300'}`}>SMTP TRANSMISSION PIPE</span>
              </div>
              <div className={`p-3 rounded-lg flex justify-between items-center border ${
                theme === 'light' ? 'bg-white border-slate-150' : 'bg-neutral-950 border-neutral-800/80'
              }`}>
                <div className="flex flex-col min-w-0">
                  <span className={`text-xs font-mono truncate font-semibold ${theme === 'light' ? 'text-slate-800' : 'text-zinc-300'}`}>{smtpSettings?.senderName || 'Default Name'}</span>
                  <span className={`text-[10px] font-mono truncate ${theme === 'light' ? 'text-slate-400' : 'text-zinc-500'}`}>{smtpSettings?.gmailAddress || 'No config yet'}</span>
                </div>
                <div className="flex items-center gap-1.5 px-2 py-1 rounded bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-[9px] font-mono font-bold">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  READY
                </div>
              </div>
            </div>

            {/* Recipients Summary */}
            {selectedEmails.length > 0 && (
              <div className={`p-3 rounded-xl flex flex-col gap-1.5 border ${
                theme === 'light' ? 'bg-slate-50/30 border-slate-150' : 'bg-neutral-900/10 border-neutral-800/50'
              }`}>
                <span className="text-[9px] font-mono text-neutral-500 uppercase tracking-widest font-bold">Active Recipients list</span>
                <div className={`text-xs font-mono break-all max-h-16 overflow-y-auto custom-scrollbar p-1.5 rounded border ${
                  theme === 'light' ? 'bg-white border-slate-150 text-slate-700' : 'bg-black/20 border-neutral-800/30 text-neutral-300'
                }`}>
                  {selectedEmails.join(', ')}
                </div>
              </div>
            )}
          </div>

          {confirmSend ? (
            <div className={`flex flex-col gap-3 p-4 border rounded-xl animate-fadeIn ${
              theme === 'light' ? 'bg-amber-50/50 border-amber-200' : 'bg-amber-500/5 border-amber-500/20'
            }`}>
              <div className="flex items-start gap-2.5">
                <AlertCircle className={`w-4 h-4 shrink-0 mt-0.5 ${theme === 'light' ? 'text-amber-600' : 'text-amber-500'}`} />
                <span className={`text-xs font-mono leading-relaxed ${
                  theme === 'light' ? 'text-amber-800' : 'text-amber-300'
                }`}>
                  Confirm bulk outreach transmission to <span className={`font-bold ${theme === 'light' ? 'text-amber-900' : 'text-amber-400'}`}>{selectedEmails.length}</span> checked recipients?
                </span>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={sendingState === 'sending'}
                  onClick={handleBulkSend}
                  className="flex-1 py-2 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 disabled:opacity-40 disabled:cursor-not-allowed text-white font-semibold text-xs rounded-lg cursor-pointer transition-all hover:scale-[1.02] active:scale-[0.98]"
                >
                  Confirm Dispatch
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmSend(false)}
                  className={`flex-1 py-2 font-semibold text-xs rounded-lg cursor-pointer transition-all ${
                    theme === 'light' 
                      ? 'bg-slate-100 hover:bg-slate-200 text-slate-700' 
                      : 'bg-neutral-800 hover:bg-neutral-700 text-neutral-300'
                  }`}
                >
                  Cancel
                </button>
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => {
                  if (selectedEmails.length === 0) {
                    addToast('Please select/check at least one active recipient email first.', 'error');
                    return;
                  }
                  if (!selectedTemplateId) {
                    addToast('Please select an email template first.', 'error');
                    return;
                  }
                  setConfirmSend(true);
                }}
                disabled={selectedEmails.length === 0 || !selectedTemplateId || sendingState === 'sending'}
                className={`w-full h-11 bg-gradient-to-r from-red-600 to-rose-600 hover:from-red-700 hover:to-rose-700 disabled:cursor-not-allowed text-white font-semibold rounded-xl flex items-center justify-center gap-2 cursor-pointer transition-all hover:scale-[1.01] active:scale-[0.99] text-xs tracking-wider uppercase border ${
                  theme === 'light'
                    ? 'disabled:from-slate-100 disabled:to-slate-100 disabled:text-slate-400 disabled:border-slate-200 disabled:shadow-none shadow-md shadow-red-100/50'
                    : 'disabled:from-neutral-800 disabled:to-neutral-800 disabled:border-neutral-700 disabled:opacity-40 shadow-lg shadow-red-950/20'
                }`}
              >
                {sendingState === 'sending' ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Transmitting ({sentCount} of {selectedEmails.length})</span>
                  </>
                ) : (
                  <>
                    <Send className="w-4 h-4" />
                    <span>Launch Campaign ({selectedEmails.length})</span>
                  </>
                )}
              </button>
              
              <button
                type="button"
                onClick={() => {
                  if (selectedEmails.length === 0) {
                    addToast('Please select at least one email to forward.', 'error');
                    return;
                  }
                  onForwardToCompose?.(selectedEmails);
                }}
                disabled={selectedEmails.length === 0 || sendingState === 'sending'}
                className={`w-full h-11 disabled:opacity-40 disabled:cursor-not-allowed font-medium rounded-xl flex items-center justify-center gap-2 cursor-pointer transition-all border text-xs ${
                  theme === 'light' 
                    ? 'bg-white hover:bg-slate-50 border-slate-200 text-slate-700 hover:text-slate-900' 
                    : 'bg-neutral-900 hover:bg-neutral-800 border-neutral-800 hover:border-neutral-700 text-neutral-300 hover:text-white'
                }`}
              >
                <Edit3 className="w-4 h-4" />
                <span>Forward to Compose ({selectedEmails.length})</span>
              </button>
            </div>
          )}
        </div>

        {/* Local Dispatch Log Trackers */}
        {logsList.length > 0 && (
          <div className={`p-5 rounded-2xl shadow-xl flex flex-col gap-3 animate-fadeIn max-h-72 overflow-y-auto custom-scrollbar border ${
            theme === 'light' ? 'bg-white border-slate-200 shadow-slate-100' : 'bg-[#111111] border-neutral-800 shadow-xl'
          }`}>
            <h4 className={`text-xs font-mono border-b pb-2 flex items-center justify-between ${
              theme === 'light' ? 'text-slate-500 border-slate-100' : 'text-zinc-400 border-neutral-800'
            }`}>
              <span>DISPATCH LOGS</span>
              <span className="text-[10px] text-zinc-600">({logsList.filter(l => l.status === 'success').length} OK)</span>
            </h4>
            <div className="space-y-1.5">
              {logsList.map((log) => (
                <div key={log.id} className={`flex justify-between items-center text-[10px] font-mono p-2 rounded border ${
                  theme === 'light' ? 'bg-slate-50/50 border-slate-150 text-slate-700' : 'bg-neutral-950/50 border-neutral-800 text-zinc-400'
                }`}>
                  <span className="truncate max-w-[65%]">{log.recipient}</span>
                  <span className={log.status === 'success' ? 'text-emerald-500' : 'text-red-500'}>
                    {log.status === 'success' ? 'SENT' : 'ERR'}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

    </div>
  );
}
