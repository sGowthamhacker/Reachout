/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { supabase } from './lib/supabase';
import StatusBadge from './components/StatusBadge';
import Sidebar from './components/Sidebar';
import Dashboard from './components/Dashboard';
import Compose from './components/Compose';
import Campaigns from './components/Campaigns';
import Templates from './components/Templates';
import OutreachLogs from './components/OutreachLogs';
import ValidationLogs from './components/ValidationLogs';
import SMTPConfig from './components/SMTPConfig';
import MXValidator from './components/MXValidator';
import Messages from './components/Messages';
import Toasts, { Toast } from './components/Toasts';
import Login from './components/Login';
import SettingsControl from './components/SettingsControl';
import SetupGuide from './components/SetupGuide';
import { ConfirmationModal } from './components/ConfirmationModal';
import AIChatAssistant from './components/AIChatAssistant';
import SleekLoader from './components/SleekLoader';

import { SMTPSettings, EmailTemplate, Campaign, SendLog, ValidationLog, AppNotification, UsageLog } from './types';

import { 
  CheckCircle2, 
  AlertTriangle, 
  Sparkles, 
  Calendar,
  Layers,
  Menu,
  X,
  Settings,
  LayoutDashboard,
  Search,
  Plus,
  Trash2,
  Edit3,
  Filter,
  CheckCircle,
  AlertCircle,
  ExternalLink,
  ChevronDown,
  ChevronUp,
  FileText,
  MailOpen,
  Loader2,
  Clock,
  ChevronLeft,
  ChevronRight,
  Play,
  Send,
  LogOut,
  Bell,
  MessageSquare,
  ShieldCheck,
  Lock,
  Crown,
  Check,
  CreditCard,
  ArrowRight,
  CalendarClock
} from 'lucide-react';

const isMXVerificationLog = (log: SendLog) => {
  if (!log || !log.campaignName) return false;
  const name = log.campaignName.toLowerCase();
  return name.startsWith('mx verification run') || name.includes('mx verification') || name.includes('mx validator');
};

export default function App() {
  // Authentication state
  const [isAuthenticated, setIsAuthenticated] = useState<boolean | null>(null);
  const [minimumLoadingDone, setMinimumLoadingDone] = useState<boolean>(false);
  const [userRole, setUserRole] = useState<'admin' | 'user'>(() => {
    if (typeof window !== 'undefined') {
      return (localStorage.getItem('userRole') as 'admin' | 'user') || 'user';
    }
    return 'user';
  });
  const [userEmail, setUserEmail] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('userEmail') || '';
    }
    return '';
  });

  // Minimum 2-second splash screen duration for smooth loading feel and to prevent stale UI flashes
  useEffect(() => {
    const timer = setTimeout(() => {
      setMinimumLoadingDone(true);
    }, 2000);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    const checkSession = async () => {
      try {
        const res = await fetch('/api/auth/session');
        const data = await res.json();
        
        if (data.authenticated) {
          setIsAuthenticated(true);
          setUserRole(data.role || 'user');
          setUserEmail(data.email || '');
          localStorage.setItem('isAuthenticated', 'true');
          localStorage.setItem('userRole', data.role || 'user');
          localStorage.setItem('userEmail', data.email || '');
        } else {
          setIsAuthenticated(false);
          localStorage.removeItem('isAuthenticated');
          localStorage.removeItem('userRole');
          localStorage.removeItem('userEmail');
        }
      } catch (err) {
        setIsAuthenticated(false);
        localStorage.removeItem('isAuthenticated');
        localStorage.removeItem('userRole');
        localStorage.removeItem('userEmail');
      }
    };
    checkSession();
  }, []);

  const [isLoggingOut, setIsLoggingOut] = useState<boolean>(false);

  const handleLogout = async () => {
    setIsLoggingOut(true);
    // Allow the overlay to fade in completely
    await new Promise(resolve => setTimeout(resolve, 500));
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } finally {
      // Clean local storage keys
      localStorage.removeItem('isAuthenticated');
      localStorage.removeItem('userRole');
      localStorage.removeItem('userEmail');

      // Reset in-memory React state variables
      setIsAuthenticated(false);
      setCampaigns([]);
      setTemplates([]);
      setLogs([]);
      setValidationLogs([]);
      setApiUsage([]);
      setCampaignTags([]);
      setNotifications([]);
      setActiveSendingCampaignId(null);
      setSendingStatuses({});

      // Allow a brief moment for the components to mount while hidden
      await new Promise(resolve => setTimeout(resolve, 400));
      setIsLoggingOut(false);
    }
  };

  const fetchWithAuth = async (url: string, options: RequestInit = {}) => {
    try {
      const res = await fetch(url, options);
      if (res.status === 401) {
        setIsAuthenticated(false);
        localStorage.removeItem('isAuthenticated');
        localStorage.removeItem('userRole');
        localStorage.removeItem('userEmail');
        throw new Error('Session expired');
      }
      return res;
    } catch (err: any) {
      if (err.message === 'Session expired') {
        addToast('Security session expired. Re-authentication required.', 'error');
      }
      throw err;
    }
  };

  // Theme state for Dark vs Light Mode
  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    if (typeof window !== 'undefined') {
      return (localStorage.getItem('theme') as 'dark' | 'light') || 'dark';
    }
    return 'dark';
  });

  const toggleTheme = () => {
    setTheme(prev => (prev === 'dark' ? 'light' : 'dark'));
  };

  useEffect(() => {
    if (typeof window !== 'undefined') {
      localStorage.setItem('theme', theme);
    }
  }, [theme]);

  // Navigation states
  const [activeTab, setActiveTab] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      const hash = window.location.hash.replace('#', '');
      const validTabs = ['dashboard', 'compose', 'campaigns', 'templates', 'logs', 'validation-logs', 'smtp', 'mx-valid', 'messages', 'login-control', 'setup-guide'];
      return (hash && validTabs.includes(hash)) ? hash : 'dashboard';
    }
    return 'dashboard';
  });

  const [isGlobalSending, setIsGlobalSending] = useState(false);
  const [globalSendingProgress, setGlobalSendingProgress] = useState(0);
  const [globalSendingCampaignName, setGlobalSendingCampaignName] = useState("");
  const [activeSendingCampaignId, setActiveSendingCampaignId] = useState<string | null>(null);
  const [sendingStatuses, setSendingStatuses] = useState<{ [campaignId: string]: { recipient: string, status: 'sending' | 'success' | 'error' }[] }>({});

  // Effect to sync activeTab with URL hash for browser history support (Back/Forward navigation)
  useEffect(() => {
    const handlePopState = () => {
      const hash = window.location.hash.replace('#', '');
      const validTabs = ['dashboard', 'compose', 'campaigns', 'templates', 'logs', 'validation-logs', 'smtp', 'mx-valid', 'messages', 'login-control', 'setup-guide'];
      if (hash && validTabs.includes(hash)) {
        setActiveTab(hash);
      } else if (!hash && activeTab !== 'dashboard') {
        setActiveTab('dashboard');
      }
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [activeTab]);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const currentHash = window.location.hash.replace('#', '');
      if (currentHash !== activeTab) {
        window.location.hash = activeTab;
      }
      // Reset scroll position when switching tabs
      const scrollContainer = document.getElementById('main-scroll-container');
      if (scrollContainer) {
        scrollContainer.scrollTo({ top: 0, behavior: 'auto' });
      } else {
        window.scrollTo({ top: 0, behavior: 'auto' });
      }
    }
  }, [activeTab]);

  const [isSidebarOpen, setIsSidebarOpen] = useState(() => {
    if (typeof window !== 'undefined') {
      return window.innerWidth >= 768;
    }
    return true;
  });
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(() => {
    if (typeof window !== 'undefined') {
      return window.innerWidth < 768;
    }
    return false;
  });

  // Track viewport changes for mobile responsiveness
  useEffect(() => {
    const handleResize = () => {
      const mobile = window.innerWidth < 768;
      setIsMobile(mobile);
      if (mobile) {
        setIsSidebarOpen(false);
      } else {
        setIsSidebarOpen(true);
      }
    };
    if (typeof window !== 'undefined') {
      window.addEventListener('resize', handleResize);
    }
    return () => {
      if (typeof window !== 'undefined') {
        window.removeEventListener('resize', handleResize);
      }
    };
  }, []);

  // Prevent body scrolling when mobile sidebar is open for smooth non-jumping overlay experience
  useEffect(() => {
    if (typeof window !== 'undefined' && typeof document !== 'undefined') {
      if (isMobile && isSidebarOpen) {
        document.body.style.overflow = 'hidden';
      } else {
        document.body.style.overflow = '';
      }
    }
    return () => {
      if (typeof document !== 'undefined') {
        document.body.style.overflow = '';
      }
    };
  }, [isMobile, isSidebarOpen]);

  // Core Data sets
  const [smtpSettings, setSmtpSettings] = useState<SMTPSettings>(() => {
    if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem('smtpSettings');
        if (saved) {
          const parsed = JSON.parse(saved);
          if (parsed && parsed.gmailAddress && !parsed.gmailAddress.includes('ragow') && !parsed.appPassword?.includes('clfu')) {
            return parsed;
          }
        }
      } catch (_) {}
    }
    return {
      gmailAddress: 'bugtest999ktest2@gmail.com',
      appPassword: '',
      senderName: 'Admin',
      senderAvatar: '',
      host: 'smtp.gmail.com',
      port: 587
    };
  });

  const [templates, setTemplates] = useState<EmailTemplate[]>([]);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [logs, setLogs] = useState<SendLog[]>([]);
  const [validationLogs, setValidationLogs] = useState<ValidationLog[]>([]);
  const [apiUsage, setApiUsage] = useState<UsageLog[]>([]);
  const [campaignTags, setCampaignTags] = useState<string[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const [composePrefillEmails, setComposePrefillEmails] = useState<string[]>([]);
  const [composePrefillBody, setComposePrefillBody] = useState<string>('');

  const [toasts, setToasts] = useState<Toast[]>([]);
  const [isLogoActive, setIsLogoActive] = useState(false);

  const processingScheduledCampaignsRef = React.useRef<Set<string>>(new Set());
  const [activeSendingIds, setActiveSendingIds] = useState<Set<string>>(new Set());

  // Generalized sending function that can be called for any campaign
  const triggerCampaignSend = async (campaign: Campaign) => {
    if (processingScheduledCampaignsRef.current.has(campaign.id)) return;
    
    // Check if user is a normal user and daily limit is exceeded
    if (userRole === 'user') {
      const today = new Date().toDateString();
      const sentToday = apiUsage.filter(u => {
        return u.type === 'send' && u.timestamp && new Date(u.timestamp).toDateString() === today;
      }).length;
      
      if (sentToday >= 25) {
        addToast('Daily outreach limit of 25 emails reached. Upgrade to Pro for unlimited outbound emails.', 'error');
        await handleUpdateCampaignProgress(campaign.id, 0, 'paused');
        return;
      }
    }

    // Mark it as processing
    processingScheduledCampaignsRef.current.add(campaign.id);
    setActiveSendingIds(prev => new Set(prev).add(campaign.id));
    
    // Generate a unique launch ID for this specific run
    const launchId = `launch-run-${Date.now()}`;
    
    // Change status to 'sending' in both local state and cloud DB
    await handleUpdateCampaignProgress(campaign.id, 0, 'sending');
    setActiveTab('campaigns');
    
    // Set global sending state
    setIsGlobalSending(true);
    setActiveSendingCampaignId(campaign.id);
    setGlobalSendingCampaignName(campaign.name);
    setGlobalSendingProgress(0);
    
    // Asynchronous sending
    (async () => {
      try {
        const recipients = campaign.recipients || [];
        
        let localSentTodayCount = apiUsage.filter(u => {
          return u.type === 'send' && u.timestamp && new Date(u.timestamp).toDateString() === new Date().toDateString();
        }).length;

        // Initialize status for this campaign
        setSendingStatuses(prev => ({
          ...prev,
          [campaign.id]: recipients.map(r => ({ recipient: r, status: 'sending' }))
        }));

        for (let i = 0; i < recipients.length; i++) {
          if (userRole === 'user' && localSentTodayCount >= 25) {
            addToast('Daily outreach limit of 25 emails reached. Remaining dispatches paused.', 'error');
            await handleUpdateCampaignProgress(campaign.id, i, 'paused');
            break;
          }

          const currentRecipient = recipients[i];
          let isSuccess = false;
          let errorMsg: string | undefined;

          try {
            // Update progress
            setGlobalSendingProgress(Math.round(((i + 1) / recipients.length) * 100));

            // Determine active template or body content
            let emailSubject = campaign.subject;
            let emailBody = "";
            const matchedTemplate = templates.find(t => t.id === campaign.templateId);
            if (matchedTemplate) {
              emailSubject = matchedTemplate.subject;
              emailBody = matchedTemplate.body;
            } else {
              // Use campaign subject and a generic body if template not found
              emailBody = "This is an outreach email from CampSec.";
            }

            const payload = {
              to: currentRecipient,
              subject: emailSubject,
              body: emailBody.replace('{name}', currentRecipient.split('@')[0]),
              smtpPort: smtpSettings?.port || 587,
              smtpHost: smtpSettings?.host || 'smtp.gmail.com',
              smtpUser: smtpSettings?.gmailAddress,
              smtpPass: smtpSettings?.appPassword,
              senderName: smtpSettings?.senderName || 'CampSec Admin'
            };

            const res = await fetch('/api/send-email', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(payload)
            });

            const data = await res.json();
            if (res.ok && data.status === 'ok') {
              isSuccess = true;
              // Update individual recipient status
              setSendingStatuses(prev => ({
                ...prev,
                [campaign.id]: prev[campaign.id].map((s, index) => index === i ? { ...s, status: 'success' } : s)
              }));
            } else {
              errorMsg = data.error || 'SMTP Error';
              // Update individual recipient status
              setSendingStatuses(prev => ({
                ...prev,
                [campaign.id]: prev[campaign.id].map((s, index) => index === i ? { ...s, status: 'error' } : s)
              }));
            }
          } catch (err: any) {
            errorMsg = err.message || 'Network error';
            // Update individual recipient status
            setSendingStatuses(prev => ({
              ...prev,
              [campaign.id]: prev[campaign.id].map((s, index) => index === i ? { ...s, status: 'error' } : s)
            }));
          }

          const singleLog: SendLog = {
            id: `log-${Date.now()}-${i}`,
            recipient: currentRecipient,
            subject: campaign.subject,
            campaignId: campaign.id,
            campaignName: campaign.name,
            launchId: launchId,
            status: isSuccess ? 'success' : 'failed',
            error: errorMsg,
            timestamp: new Date().toISOString()
          };

          // Append to logs globally
          await handleAddSendLogs([singleLog]);

          if (isSuccess) {
            localSentTodayCount++;
          }

          // Update progress
          const simulationIndex = i + 1;
          await handleUpdateCampaignProgress(
            campaign.id,
            simulationIndex,
            simulationIndex >= recipients.length ? 'completed' : 'sending'
          );

          // Small delay between sends to respect SMTP rate limits
          await new Promise(resolve => setTimeout(resolve, 800));
        }

        // Finished sending
        addToast(`Campaign "${campaign.name}" dispatched successfully!`, 'success');
      } catch (err) {
        console.error('Error dispatching campaign:', err);
      } finally {
        setIsGlobalSending(false);
        setActiveSendingCampaignId(null);
        processingScheduledCampaignsRef.current.delete(campaign.id);
        setActiveSendingIds(prev => {
          const next = new Set(prev);
          next.delete(campaign.id);
          return next;
        });
      }
    })();
  };

  // Background processing of scheduled campaigns
  useEffect(() => {
    if (isAuthenticated !== true) return;
    
    const interval = setInterval(async () => {
      const now = new Date();
      const scheduledCampaigns = campaigns.filter(camp => 
        camp.status === 'draft' && 
        camp.scheduledAt && 
        new Date(camp.scheduledAt) <= now &&
        !processingScheduledCampaignsRef.current.has(camp.id)
      );

      if (scheduledCampaigns.length === 0) return;

      for (const campaign of scheduledCampaigns) {
        addToast(`Scheduled campaign "${campaign.name}" is starting...`, 'success');
        triggerCampaignSend(campaign);
      }
    }, 5000);

    return () => clearInterval(interval);
  }, [campaigns, isAuthenticated, templates, smtpSettings, userRole]);

  useEffect(() => {
    const handleLanded = () => {
      setIsLogoActive(true);
      setTimeout(() => setIsLogoActive(false), 1600);
    };
    window.addEventListener('campsec-airplane-landed', handleLanded);
    return () => {
      window.removeEventListener('campsec-airplane-landed', handleLanded);
    };
  }, []);

  const [confirmModal, setConfirmModal] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    onConfirm: () => void;
    confirmText?: string;
    variant?: 'danger' | 'warning' | 'info';
  }>({
    isOpen: false,
    title: '',
    message: '',
    onConfirm: () => {}
  });

  const showConfirm = (options: {
    title: string;
    message: string;
    onConfirm: () => void;
    confirmText?: string;
    variant?: 'danger' | 'warning' | 'info';
  }) => {
    setConfirmModal({
      ...options,
      isOpen: true
    });
  };

  const handleForwardToCompose = (emails: string[]) => {
    setComposePrefillEmails(emails);
    setActiveTab('compose');
  };

  const handleForwardToComposeBody = (body: string) => {
    setComposePrefillBody(body);
    setActiveTab('compose');
  };

  const handleAddTag = async (name: string) => {
    try {
      const res = await fetchWithAuth('/api/campaign-tags', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name })
      });
      const data = await res.json();
      if (data.status === 'ok') {
        setCampaignTags(data.tags);
        addToast(`'${name}' added to outreach sets.`, 'success');
      } else {
        addToast(data.error || 'Failed to add tag.', 'error');
      }
    } catch (e: any) {
      addToast(e.message || 'Failed to add tag.', 'error');
    }
  };

  const handleRenameTag = async (oldName: string, newName: string) => {
    try {
      const res = await fetchWithAuth('/api/campaign-tags', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: newName, oldName })
      });
      const data = await res.json();
      if (data.status === 'ok') {
        setCampaignTags(data.tags);
        // Sync local campaigns state
        setCampaigns(prev => {
          const next = prev.map(c => c.tag === oldName ? { ...c, tag: newName } : c);
          saveToStorage('campaigns', next);
          return next;
        });
        addToast('Tag renamed and synced records.', 'success');
      } else {
        addToast(data.error || 'Failed to rename tag.', 'error');
      }
    } catch (e: any) {
      addToast(e.message || 'Failed to rename tag.', 'error');
    }
  };

  const handleDeleteTag = async (tag: string) => {
    try {
      const res = await fetchWithAuth(`/api/campaign-tags/${encodeURIComponent(tag)}`, {
        method: 'DELETE'
      });
      const data = await res.json();
      if (data.status === 'ok') {
        setCampaignTags(data.tags);
        // Soft unlink in local state
        setCampaigns(prev => {
          const next = prev.map(c => c.tag === tag ? { ...c, tag: null } : c);
          saveToStorage('campaigns', next);
          return next;
        });
        addToast('Outreach set removed and records unlinked.', 'success');
      } else {
        addToast(data.error || 'Failed to delete set.', 'error');
      }
    } catch (e: any) {
      addToast(e.message || 'Failed to delete set.', 'error');
    }
  };

  // SMTP connection status indicators
  const [isConnected, setIsConnected] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState(true);

  const getStorageKey = (key: string) => {
    if (userRole === 'user' && userEmail) {
      return `user_${userEmail}_${key}`;
    }
    return key;
  };

  const saveToStorage = (key: string, data: any) => {
    localStorage.setItem(getStorageKey(key), JSON.stringify(data));
  };

  // Fetch initial data from Supabase and hydrate from localStorage
  useEffect(() => {
    if (isAuthenticated !== true) return;
    if (userRole === 'user' && !userEmail) return;

    async function loadData() {
      setIsLoading(true);
      try {
        // 1. Initially try to hydrate from localStorage for instant-load using prefixed keys
        const savedTemplates = localStorage.getItem(getStorageKey('templates'));
        if (savedTemplates) setTemplates(JSON.parse(savedTemplates));

        const savedCampaigns = localStorage.getItem(getStorageKey('campaigns'));
        if (savedCampaigns) setCampaigns(JSON.parse(savedCampaigns));
        else setCampaigns([]);

        const savedLogs = localStorage.getItem(getStorageKey('logs'));
        if (savedLogs) setLogs(JSON.parse(savedLogs));
        else setLogs([]);

        const savedValidationLogs = localStorage.getItem(getStorageKey('validationLogs'));
        if (savedValidationLogs) setValidationLogs(JSON.parse(savedValidationLogs));
        else setValidationLogs([]);

        const savedApiUsage = localStorage.getItem(getStorageKey('apiUsage'));
        if (savedApiUsage) setApiUsage(JSON.parse(savedApiUsage));
        else setApiUsage([]);

        // Load active SMTP configuration from backend API
        try {
          const res = await fetchWithAuth('/api/smtp-config');
          const data = await res.json();
          if (data.status === 'ok' && data.profiles && data.profiles.length > 0) {
            const primaryProfil = data.profiles.find((p: any) => p.id === 'primary') || data.profiles[0];
            setSmtpSettings(primaryProfil);
            saveToStorage('smtpSettings', primaryProfil);
            setIsConnected(primaryProfil.isVerified || false);
          } else {
            if (userRole === 'admin') {
              const savedSmtp = localStorage.getItem(getStorageKey('smtpSettings'));
              if (savedSmtp) {
                const parsed = JSON.parse(savedSmtp);
                setSmtpSettings(parsed);
                setIsConnected(parsed.isVerified || false);
              } else {
                setSmtpSettings({ 
                  id: 'primary', 
                  gmailAddress: 'bugtest999ktest2@gmail.com', 
                  appPassword: '', 
                  senderName: 'Admin', 
                  senderAvatar: '', 
                  host: 'smtp.gmail.com', 
                  port: 587 
                });
                setIsConnected(false);
              }
            } else {
              const savedSmtp = localStorage.getItem(getStorageKey('smtpSettings'));
              if (savedSmtp) {
                const parsed = JSON.parse(savedSmtp);
                setSmtpSettings(parsed);
                setIsConnected(parsed.isVerified || false);
              } else {
                setSmtpSettings({
                  id: userEmail || '',
                  gmailAddress: userEmail || '',
                  appPassword: '',
                  senderName: '',
                  senderAvatar: '',
                  host: 'smtp.gmail.com',
                  port: 587
                });
                setIsConnected(false);
                setActiveTab('smtp');
                addToast('Please configure your SMTP settings to begin.', 'success');
              }
            }
          }
        } catch (err) {
          console.error("Failed to load active SMTP config:", err);
          const savedSmtp = localStorage.getItem(getStorageKey('smtpSettings'));
          if (savedSmtp) {
            try {
              const parsed = JSON.parse(savedSmtp);
              if (parsed.gmailAddress?.includes('ragow')) {
                localStorage.removeItem(getStorageKey('smtpSettings'));
              } else {
                setSmtpSettings(parsed);
                setIsConnected(parsed.isVerified || false);
              }
            } catch {
              localStorage.removeItem(getStorageKey('smtpSettings'));
            }
          }
        }

        // If the logged-in user is a normal user (non-admin), we keep their templates/campaigns in localStorage but load/sync their logs from Supabase securely
        if (userRole === 'user') {
          setCampaignTags([]);
          const localTemplates = localStorage.getItem(getStorageKey('templates'));
          if (!localTemplates) {
            const { DEFAULT_SECURITY_TEMPLATES } = await import('./data/securityTemplates');
            setTemplates(DEFAULT_SECURITY_TEMPLATES);
            saveToStorage('templates', DEFAULT_SECURITY_TEMPLATES);
          } else {
            setTemplates(JSON.parse(localTemplates));
          }
          
          const localCampaigns = localStorage.getItem(getStorageKey('campaigns'));
          if (localCampaigns) setCampaigns(JSON.parse(localCampaigns));
          else setCampaigns([]);

          // 1. Isolated Fetch logs for normal user (where sender === userEmail)
          try {
            const { data: logsData } = await supabase.from('logs').select('*').eq('sender', userEmail).order('timestamp', { ascending: false });
            if (logsData && logsData.length > 0) {
              setLogs(logsData);
              saveToStorage('logs', logsData);
            } else {
              const localLogs = localStorage.getItem(getStorageKey('logs'));
              if (localLogs) setLogs(JSON.parse(localLogs));
              else setLogs([]);
            }
          } catch (e) {
            console.log('User logs fetch failed:', e);
            const localLogs = localStorage.getItem(getStorageKey('logs'));
            if (localLogs) setLogs(JSON.parse(localLogs));
          }

          // 2. Isolated Fetch validation logs for normal user (where user_email === userEmail)
          try {
            const { data: valLogsData } = await supabase.from('validation_logs').select('*').eq('user_email', userEmail).order('timestamp', { ascending: false });
            if (valLogsData && valLogsData.length > 0) {
              setValidationLogs(valLogsData);
              saveToStorage('validationLogs', valLogsData);
            } else {
              const localValidationLogs = localStorage.getItem(getStorageKey('validationLogs'));
              if (localValidationLogs) setValidationLogs(JSON.parse(localValidationLogs));
              else setValidationLogs([]);
            }
          } catch (e) {
            console.log('User validation logs fetch failed:', e);
            const localValidationLogs = localStorage.getItem(getStorageKey('validationLogs'));
            if (localValidationLogs) setValidationLogs(JSON.parse(localValidationLogs));
          }

          // 3. Isolated Fetch API usage for normal user (where email === userEmail)
          try {
            const { data: apiUsageData } = await supabase.from('api_usage').select('*').eq('email', userEmail).order('timestamp', { ascending: false });
            if (apiUsageData && apiUsageData.length > 0) {
              setApiUsage(apiUsageData);
              saveToStorage('apiUsage', apiUsageData);
            } else {
              const localApiUsage = localStorage.getItem(getStorageKey('apiUsage'));
              if (localApiUsage) setApiUsage(JSON.parse(localApiUsage));
              else setApiUsage([]);
            }
          } catch (e) {
            console.log('User api_usage fetch failed:', e);
            const localApiUsage = localStorage.getItem(getStorageKey('apiUsage'));
            if (localApiUsage) setApiUsage(JSON.parse(localApiUsage));
          }

          setIsLoading(false);
          return;
        }
        
        // 2. Fetch from Supabase as source of truth
        try {
          const { data: templatesData } = await supabase.from('templates').select('*');
          if (templatesData) {
            if (templatesData.length === 0) {
              // Auto-seed the 5 default security templates for our user
              const { DEFAULT_SECURITY_TEMPLATES } = await import('./data/securityTemplates');
              await supabase.from('templates').upsert(DEFAULT_SECURITY_TEMPLATES);
              setTemplates(DEFAULT_SECURITY_TEMPLATES);
              saveToStorage('templates', DEFAULT_SECURITY_TEMPLATES);
            } else {
              setTemplates(templatesData);
              saveToStorage('templates', templatesData);
            }
          }
        } catch (e) {
          console.log('Templates table fetch failed:', e);
        }
        
        try {
          const { data: campaignsData } = await supabase.from('campaigns').select('*');
          if (campaignsData) {
            setCampaigns(campaignsData);
            saveToStorage('campaigns', campaignsData);
          }
        } catch (e) {
          console.log('Campaigns table fetch failed:', e);
        }
        
        try {
          const { data: logsData } = await supabase.from('logs').select('*').order('timestamp', { ascending: false });
          if (logsData) {
            setLogs(logsData);
            saveToStorage('logs', logsData);
          }
        } catch (e) {
          console.log('Logs table fetch failed:', e);
        }
        
        try {
          const { data: valLogsData } = await supabase.from('validation_logs').select('*').order('timestamp', { ascending: false });
          if (valLogsData) {
            setValidationLogs(valLogsData);
            saveToStorage('validationLogs', valLogsData);
          }
        } catch (e) {
          console.log('Validation logs table fetch failed:', e);
        }

        try {
          const { data: apiUsageData } = await supabase.from('api_usage').select('*').order('timestamp', { ascending: false });
          if (apiUsageData) {
            setApiUsage(apiUsageData);
            saveToStorage('apiUsage', apiUsageData);
          }
        } catch (e) {
          console.log('api_usage table fetch failed (table may not exist yet):', e);
        }

        try {
          const { data: notificationsData } = await supabase.from('notifications').select('*').eq('isRead', false).order('timestamp', { ascending: false });
          if (notificationsData) {
            setNotifications(notificationsData.map((n: any) => ({
              id: n.id,
              title: n.title,
              message: n.message,
              type: n.type,
              isRead: n.isRead,
              recipientEmail: n.recipientEmail,
              timestamp: n.timestamp
            })));
            saveToStorage('notifications', notificationsData);
          }
        } catch (e) {
          console.log('Notifications table fetch failed:', e);
        }

        // Fetch campaign tags
        try {
          const res = await fetchWithAuth('/api/campaign-tags');
          const data = await res.json();
          if (data.status === 'ok') {
            setCampaignTags(data.tags);
          }
        } catch (e) {
          console.log('Campaign tags fetch failed:', e);
        }
        
      } catch (error) {
        console.error('Error fetching data:', error);
      } finally {
        setIsLoading(false);
      }
    }
    loadData();

    let logsSubscription: any = null;
    let campaignsSubscription: any = null;
    let templatesSubscription: any = null;
    let validationLogsSubscription: any = null;
    let apiUsageSubscription: any = null;
    let notificationsSubscription: any = null;

    if (userRole !== 'user') {
      // Set up real-time subscriptions for admin
      logsSubscription = supabase.channel('public:logs')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'logs' }, async () => {
          const { data: logsData } = await supabase.from('logs').select('*').order('timestamp', { ascending: false });
          if (logsData) {
            setLogs(logsData);
            saveToStorage('logs', logsData);
          }
        })
        .subscribe();

      campaignsSubscription = supabase.channel('public:campaigns')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'campaigns' }, async () => {
          const { data: campaignsData } = await supabase.from('campaigns').select('*');
          if (campaignsData) {
            setCampaigns(campaignsData);
            saveToStorage('campaigns', campaignsData);
          }
        })
        .subscribe();

      templatesSubscription = supabase.channel('public:templates')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'templates' }, async () => {
          const { data: templatesData } = await supabase.from('templates').select('*');
          if (templatesData) {
            setTemplates(templatesData);
            saveToStorage('templates', templatesData);
          }
        })
        .subscribe();

      validationLogsSubscription = supabase.channel('public:validation_logs')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'validation_logs' }, async () => {
          const { data: valLogsData } = await supabase.from('validation_logs').select('*').order('timestamp', { ascending: false });
          if (valLogsData) {
            setValidationLogs(valLogsData);
            saveToStorage('validationLogs', valLogsData);
          }
        })
        .subscribe();

      apiUsageSubscription = supabase.channel('public:api_usage')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'api_usage' }, async () => {
          const { data: apiUsageData } = await supabase.from('api_usage').select('*').order('timestamp', { ascending: false });
          if (apiUsageData) {
            setApiUsage(apiUsageData);
            saveToStorage('apiUsage', apiUsageData);
          }
        })
        .subscribe();

      notificationsSubscription = supabase.channel('public:notifications')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'notifications' }, async () => {
          const { data: notificationsData } = await supabase.from('notifications').select('*').eq('isRead', false).order('timestamp', { ascending: false });
          if (notificationsData) {
            setNotifications(notificationsData.map((n: any) => ({
              id: n.id,
              title: n.title,
              message: n.message,
              type: n.type,
              isRead: n.isRead,
              recipientEmail: n.recipientEmail,
              timestamp: n.timestamp
            })));
            saveToStorage('notifications', notificationsData);
          }
        })
        .subscribe();
    } else {
      // Set up real-time subscriptions for user role
      logsSubscription = supabase.channel(`public:logs:${userEmail}`)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'logs' }, async () => {
          const { data: logsData } = await supabase.from('logs').select('*').eq('sender', userEmail).order('timestamp', { ascending: false });
          if (logsData) {
            setLogs(logsData);
            saveToStorage('logs', logsData);
          }
        })
        .subscribe();

      validationLogsSubscription = supabase.channel(`public:validation_logs:${userEmail}`)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'validation_logs' }, async () => {
          const { data: valLogsData } = await supabase.from('validation_logs').select('*').eq('user_email', userEmail).order('timestamp', { ascending: false });
          if (valLogsData) {
            setValidationLogs(valLogsData);
            saveToStorage('validationLogs', valLogsData);
          }
        })
        .subscribe();

      apiUsageSubscription = supabase.channel(`public:api_usage:${userEmail}`)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'api_usage' }, async () => {
          const { data: apiUsageData } = await supabase.from('api_usage').select('*').eq('email', userEmail).order('timestamp', { ascending: false });
          if (apiUsageData) {
            setApiUsage(apiUsageData);
            saveToStorage('apiUsage', apiUsageData);
          }
        })
        .subscribe();
    }

    return () => {
      if (logsSubscription) supabase.removeChannel(logsSubscription);
      if (campaignsSubscription) supabase.removeChannel(campaignsSubscription);
      if (templatesSubscription) supabase.removeChannel(templatesSubscription);
      if (validationLogsSubscription) supabase.removeChannel(validationLogsSubscription);
      if (apiUsageSubscription) supabase.removeChannel(apiUsageSubscription);
      if (notificationsSubscription) supabase.removeChannel(notificationsSubscription);
    };
  }, [isAuthenticated, userRole, userEmail]);

  const addToast = (message: string, type: 'success' | 'error') => {
    const isDuplicate = toasts.some(t => t.message === message);
    if (isDuplicate) return;

    const id = Math.random().toString(36).substring(7);
    setToasts(prev => {
      if (prev.some(t => t.message === message)) {
        return prev;
      }
      return [...prev, { id, message, type }];
    });

    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
    }, 5000);
  };

  const removeToast = (id: string) => {
    setToasts(prev => prev.filter(t => t.id !== id));
  };

  // Data persistence helper functions passed into sub-components
  const handleSaveSMTPSettings = async (payload: SMTPSettings) => {
    setSmtpSettings(payload);
    saveToStorage('smtpSettings', payload);
  };

  const handleSaveTemplate = async (payload: EmailTemplate) => {
    const isNew = !templates.some(t => t.id === payload.id);
    if (userRole === 'user' && isNew && templates.length >= 5) {
      addToast('Cannot save template. Standard users are limited to 5 email blueprints. Please upgrade to Pro.', 'error');
      return;
    }

    setTemplates(prev => {
      const idx = prev.findIndex(t => t.id === payload.id);
      let next;
      if (idx > -1) {
        next = [...prev];
        next[idx] = payload;
      } else {
        next = [payload, ...prev];
      }
      saveToStorage('templates', next);
      return next;
    });
    if (userRole === 'user') {
      addToast('Template saved', 'success');
      return;
    }
    try {
      await supabase.from('templates').upsert(payload);
      addToast('Template saved', 'success');
    } catch (e) {
      console.log('Save Template failed:', e);
      addToast('Failed to save template', 'error');
    }
  };

  const handleDeleteTemplate = async (id: string, name: string) => {
    showConfirm({
      title: 'Delete Template',
      message: `Are you sure you want to permanently delete the "${name}" email template?`,
      confirmText: 'Delete Template',
      onConfirm: async () => {
        setTemplates(prev => {
          const next = prev.filter(t => t.id !== id);
          saveToStorage('templates', next);
          return next;
        });
        if (userRole === 'user') {
          addToast('Template deleted', 'success');
          return;
        }
        try {
          const { error } = await supabase.from('templates').delete().eq('id', id);
          if (error) throw error;
          addToast('Template deleted', 'success');
        } catch (e) {
          console.error('Delete template failed:', e);
          addToast('Failed to delete template', 'error');
        }
      }
    });
  };

  const handleSeedTemplates = async () => {
    try {
      const { DEFAULT_SECURITY_TEMPLATES } = await import('./data/securityTemplates');
      setTemplates(prev => {
        // Prevent duplicate IDs
        const filteredPrev = prev.filter(p => !DEFAULT_SECURITY_TEMPLATES.some(d => d.id === p.id));
        const next = [...DEFAULT_SECURITY_TEMPLATES, ...filteredPrev];
        saveToStorage('templates', next);
        return next;
      });

      if (userRole === 'user') {
        addToast('5 Security & VDP templates successfully imported / updated!', 'success');
        return;
      }

      const { error } = await supabase.from('templates').upsert(DEFAULT_SECURITY_TEMPLATES);
      if (error) throw error;
      addToast('5 Security & VDP templates successfully imported / updated!', 'success');
    } catch (e) {
      console.error('Error seeding templates:', e);
      addToast('Failed to seed templates to cloud database', 'error');
    }
  };

  const handleSaveCampaign = async (payload: Campaign, silent: boolean = false) => {
    // Sanitize tag: convert empty string to null for DB foreign key satisfaction
    const sanitizedPayload = {
      ...payload,
      tag: payload.tag && payload.tag.trim() !== '' ? payload.tag : null
    };

    setCampaigns(prev => {
      const idx = prev.findIndex(c => c.id === sanitizedPayload.id);
      let next;
      if (idx > -1) {
        next = [...prev];
        next[idx] = sanitizedPayload;
      } else {
        next = [sanitizedPayload, ...prev];
      }
      saveToStorage('campaigns', next);
      return next;
    });
    if (userRole === 'user') {
      if (!silent) addToast('Campaign saved', 'success');
      return;
    }
    try {
      const { error } = await supabase.from('campaigns').upsert(sanitizedPayload);
      if (error) throw error;
      if (!silent) addToast('Campaign saved', 'success');
    } catch (e: any) {
      console.error('Save campaign failed:', e);
      addToast(e.message || 'Failed to save campaign', 'error');
    }
  };

  const handleDeleteCampaign = async (id: string, name: string) => {
    showConfirm({
      title: 'Delete Campaign',
      message: `Permanently destroy all records for "${name}"? This action cannot be undone.`,
      confirmText: 'Delete Campaign',
      onConfirm: async () => {
        setCampaigns(prev => {
          const next = prev.filter(c => c.id !== id);
          saveToStorage('campaigns', next);
          return next;
        });
        if (userRole === 'user') {
          addToast('Campaign deleted', 'success');
          return;
        }
        try {
          const { error } = await supabase.from('campaigns').delete().eq('id', id);
          if (error) throw error;
          addToast('Campaign deleted', 'success');
        } catch (e) {
          console.error('Delete campaign failed:', e);
          addToast('Failed to delete campaign', 'error');
        }
      }
    });
  };

  const handleDeleteCampaignsByTag = async (tag: string) => {
    if (userRole === 'user') {
      setCampaigns(prev => {
        const next = prev.filter(c => c.tag !== tag);
        saveToStorage('campaigns', next);
        return next;
      });
      addToast(`All records in '${tag}' set have been purged.`, 'success');
      return;
    }
    try {
      const { error } = await supabase.from('campaigns').delete().eq('tag', tag);
      if (error) throw error;
      
      setCampaigns(prev => {
        const next = prev.filter(c => c.tag !== tag);
        saveToStorage('campaigns', next);
        return next;
      });
      addToast(`All records in '${tag}' set have been purged.`, 'success');
    } catch (e) {
      console.error('Delete campaigns by tag failed:', e);
      addToast('Failed to clear tag set from database', 'error');
    }
  };

  const handleAddApiUsage = async (newUsage: Omit<UsageLog, 'id'>[]) => {
    const logsWithId: UsageLog[] = newUsage.map(u => ({
      id: crypto.randomUUID(),
      email: u.email || userEmail || 'unknown',
      type: u.type,
      provider: u.provider,
      timestamp: u.timestamp || new Date().toISOString(),
      details: u.details
    }));

    setApiUsage(prev => {
      const next = [...logsWithId, ...prev];
      saveToStorage('apiUsage', next);
      return next;
    });

    try {
      const { error } = await supabase.from('api_usage').insert(logsWithId);
      if (error) console.error('Insert api_usage failed:', error);
    } catch (e) {
      console.log('Insert api_usage failed:', e);
    }
  };

  const handleAddSendLogs = async (payloadLogs: SendLog[]) => {
    setLogs(prev => {
      const next = [...payloadLogs, ...prev];
      saveToStorage('logs', next);
      return next;
    });

    // Also add to persistent api_usage
    const usagePayload = payloadLogs.map(log => ({
      email: userEmail || 'unknown',
      type: 'send' as const,
      provider: 'Nodemailer',
      timestamp: log.timestamp || new Date().toISOString(),
      details: JSON.stringify({ recipient: log.recipient, campaignId: log.campaignId, status: log.status })
    }));
    await handleAddApiUsage(usagePayload);

    try {
      // Map campaignId to campaign_id if needed, but here we assume the DB column might be named campaignId or campaign_id
      // Let's use the exact names from our SendLog interface for now or check supabase_schema.sql
      const dbPayload = payloadLogs.map(log => ({
        id: log.id,
        recipient: log.recipient,
        subject: log.subject,
        campaignId: log.campaignId,
        campaignName: log.launchId ? `${log.campaignName} [LID:${log.launchId}]` : log.campaignName,
        status: log.status,
        timestamp: log.timestamp,
        error: log.error,
        sender: userEmail || 'unknown'
      }));
      await supabase.from('logs').insert(dbPayload);
    } catch (e) {
      console.log('Insert logs failed:', e);
    }
  };

  const handleAddValidationLogs = async (newLogs: ValidationLog[]) => {
    setValidationLogs(prev => {
      const next = [...newLogs, ...prev];
      saveToStorage('validationLogs', next);
      return next;
    });

    // Also add to persistent api_usage
    const usagePayload = newLogs.map(log => ({
      email: userEmail || 'unknown',
      type: 'validation' as const,
      provider: log.provider || 'None',
      timestamp: log.timestamp || new Date().toISOString(),
      details: JSON.stringify({ email: log.email, isValid: log.isValid })
    }));
    await handleAddApiUsage(usagePayload);

    try {
      const dbPayload = newLogs.map(log => ({
        id: log.id,
        email: log.email,
        isValid: log.isValid,
        mxRecords: log.mxRecords || null,
        error: log.error || null,
        details: log.details || null,
        timestamp: log.timestamp || new Date().toISOString(),
        user_email: userEmail || 'unknown'
      }));
      const { error } = await supabase.from('validation_logs').insert(dbPayload);
      if (error) console.error('Insert validation logs failed:', error);
    } catch (e) {
      console.log('Insert validation logs failed:', e);
    }
  };

  const handleClearValidationLogsFiltered = async (isValidLogs: boolean) => {
    if (userRole === 'user') {
      setValidationLogs(prev => {
        const next = prev.filter(log => log.isValid !== isValidLogs);
        saveToStorage('validationLogs', next);
        return next;
      });
      addToast(`${isValidLogs ? 'Valid' : 'Invalid'} validation logs cleared.`, 'success');
      return;
    }
    try {
      const { error } = await supabase.from('validation_logs').delete().eq('isValid', isValidLogs);
      if (error) throw error;
      
      setValidationLogs(prev => {
        const next = prev.filter(log => log.isValid !== isValidLogs);
        saveToStorage('validationLogs', next);
        return next;
      });
      addToast(`${isValidLogs ? 'Valid' : 'Invalid'} validation logs cleared.`, 'success');
    } catch (e) {
      console.error('Clear validation logs failed:', e);
      addToast('Failed to clear validation logs from database: ' + (e as any).message, 'error');
    }
  };

  const handleMarkNotificationAsRead = async (id: string) => {
    if (userRole === 'user') {
      setNotifications(prev => prev.map(n => n.id === id ? { ...n, isRead: true } : n));
      return;
    }
    try {
      const { error } = await supabase.from('notifications').update({ isRead: true }).eq('id', id);
      if (error) throw error;
      
      setNotifications(prev => prev.map(n => n.id === id ? { ...n, isRead: true } : n));
    } catch (e) {
      console.error('Marking notification as read failed:', e);
    }
  };

  const handleMarkAllNotificationsAsRead = async () => {
    if (userRole === 'user') {
      setNotifications(prev => prev.map(n => ({ ...n, isRead: true })));
      addToast('All notifications marked as read', 'success');
      return;
    }
    try {
      const { error } = await supabase.from('notifications').update({ isRead: true }).eq('isRead', false);
      if (error) throw error;
      
      setNotifications(prev => prev.map(n => ({ ...n, isRead: true })));
      addToast('All notifications marked as read', 'success');
    } catch (e) {
      console.error('Mark all notifications as read failed:', e);
    }
  };

  const handleClearNotifications = async () => {
    if (userRole === 'user') {
      setNotifications([]);
      saveToStorage('notifications', []);
      addToast('Notifications cleared', 'success');
      return;
    }
    try {
      const { error } = await supabase.from('notifications').delete().neq('id', '_');
      if (error) throw error;
      
      setNotifications([]);
      saveToStorage('notifications', []);
      addToast('Notifications cleared', 'success');
    } catch (e) {
      console.error('Clear notifications failed:', e);
      addToast('Failed to clear notifications.', 'error');
    }
  };

  const handleAddSampleReplyNotification = async (companyName: string, messagePreview: string) => {
    const id = 'notif_' + Math.floor(Math.random() * 1000000);
    const newNotif: AppNotification = {
      id,
      title: `${companyName} Replied`,
      message: messagePreview,
      type: 'reply',
      isRead: false,
      recipientEmail: smtpSettings.gmailAddress,
      timestamp: new Date().toISOString()
    };
    if (userRole === 'user') {
      setNotifications(prev => [newNotif, ...prev]);
      saveToStorage('notifications', [newNotif, ...notifications]);
      return;
    }
    try {
      await supabase.from('notifications').insert({
        id: newNotif.id,
        title: newNotif.title,
        message: newNotif.message,
        type: newNotif.type,
        isRead: newNotif.isRead,
        "recipientEmail": newNotif.recipientEmail,
        timestamp: newNotif.timestamp
      });
      setNotifications(prev => [newNotif, ...prev]);
    } catch (e) {
      console.error('Failed to add reply notification:', e);
    }
  };

  const handleClearLogs = async () => {
    if (userRole === 'user') {
      setLogs(prev => {
        const next = prev.filter(isMXVerificationLog);
        saveToStorage('logs', next);
        return next;
      });
      addToast('Send logs cleared.', 'success');
      return;
    }
    try {
      const { error } = await supabase.from('logs').delete().not('campaignName', 'like', 'MX Verification Run%');
      if (error) throw error;
      
      setLogs(prev => {
        const next = prev.filter(isMXVerificationLog);
        saveToStorage('logs', next);
        return next;
      });
      addToast('Send logs cleared.', 'success');
    } catch (e) {
      console.error('Clear logs failed:', e);
      addToast('Failed to clear logs from database: ' + (e as any).message, 'error');
    }
  };

  const handleDeleteLogs = async (logIds: string[]) => {
    if (userRole === 'user') {
      setLogs(prev => {
        const next = prev.filter(log => !logIds.includes(log.id));
        saveToStorage('logs', next);
        return next;
      });
      addToast(`${logIds.length} log${logIds.length > 1 ? 's' : ''} deleted.`, 'success');
      return;
    }
    try {
      const { error } = await supabase.from('logs').delete().in('id', logIds);
      if (error) throw error;
      
      setLogs(prev => {
        const next = prev.filter(log => !logIds.includes(log.id));
        saveToStorage('logs', next);
        return next;
      });
      addToast(`${logIds.length} log${logIds.length > 1 ? 's' : ''} deleted.`, 'success');
    } catch (e) {
      console.error('Delete logs failed:', e);
      addToast('Failed to delete logs from database: ' + (e as any).message, 'error');
    }
  };

  const handleDeleteValidationLogs = async (logIds: string[]) => {
    if (userRole === 'user') {
      setValidationLogs(prev => {
        const next = prev.filter(log => !logIds.includes(log.id));
        saveToStorage('validationLogs', next);
        return next;
      });
      addToast(`${logIds.length} validation log${logIds.length > 1 ? 's' : ''} deleted.`, 'success');
      return;
    }
    try {
      const { error } = await supabase.from('validation_logs').delete().in('id', logIds);
      if (error) throw error;
      
      setValidationLogs(prev => {
        const next = prev.filter(log => !logIds.includes(log.id));
        saveToStorage('validationLogs', next);
        return next;
      });
      addToast(`${logIds.length} validation log${logIds.length > 1 ? 's' : ''} deleted.`, 'success');
    } catch (e) {
      console.error('Delete validation logs failed:', e);
      addToast('Failed to delete validation logs from database: ' + (e as any).message, 'error');
    }
  };

  const handleClearValidationSendLogs = async () => {
    if (userRole === 'user') {
      setLogs([]);
      saveToStorage('logs', []);
      addToast('Sent logs cleared.', 'success');
      return;
    }
    try {
      const { error } = await supabase.from('logs').delete().neq('id', '_');
      if (error) throw error;
      
      setLogs([]);
      saveToStorage('logs', []);
      addToast('Sent logs cleared.', 'success');
    } catch (e) {
      console.error('Clear sent logs failed:', e);
      addToast('Failed to clear sent logs: ' + (e as any).message, 'error');
    }
  };

  const handleRefreshLogs = async () => {
    if (userRole === 'user') return;
    try {
        const { data: logsData } = await supabase.from('logs').select('*');
        if (logsData) {
            setLogs(logsData);
            saveToStorage('logs', logsData);
        }
    } catch (e) {
        console.error('Refresh logs failed:', e);
    }
  };

  // Progressive batch updating for simulated sequential send sessions
  const handleUpdateCampaignProgress = async (campId: string, progressSent: number, status: 'sending' | 'completed' | 'paused') => {
    setCampaigns(prev => {
      const existingCampaign = prev.find(c => c.id === campId);
      if (!existingCampaign) return prev;

      let finalOpen = existingCampaign.openRate;
      let finalClick = existingCampaign.clickRate;
      
      // Randomly simulate premium campaign metrics once it successfully completes sending
      if (status === 'completed' && existingCampaign.status !== 'completed' && existingCampaign.recipients.length > 0) {
        finalOpen = Math.round(55 + Math.random() * 32); // gold/green range
        finalClick = Math.round(finalOpen * 0.35);
      }

      const updatedCampaign = {
        ...existingCampaign,
        sentCount: progressSent,
        status: status,
        openRate: finalOpen,
        clickRate: finalClick
      };

      if (userRole !== 'user') {
        // Perform Supabase update asynchronously based on the local value
        (async () => {
          try {
            const { error } = await supabase.from('campaigns').update(updatedCampaign).eq('id', campId);
            if (error) console.log('Update campaign progress failed:', error);
          } catch (err) {
            console.log('Update campaign progress failed:', err);
          }
        })();
      }

      const nextCampaigns = prev.map(c => c.id === campId ? updatedCampaign : c);
      saveToStorage('campaigns', nextCampaigns);
      return nextCampaigns;
    });
  };

  // Header Title strings mapping for slick aesthetic
  const renderHeaderDetails = () => {
    switch (activeTab) {
      case 'dashboard':
        return { title: 'Dashboard', subtitle: 'Overview of your email outreach' };
      case 'mx-valid':
        return { title: 'Email Validator', subtitle: 'Verify recipient email servers before sending' };
      case 'compose':
        return { title: 'Compose Emails', subtitle: 'Create and send new emails' };
      case 'campaigns':
        return { title: 'Campaigns', subtitle: 'Manage your active and completed campaigns' };
      case 'templates':
        return { title: 'Templates', subtitle: 'Manage your email content templates' };
      case 'logs':
        return { title: 'Email Logs', subtitle: 'Recent email sending activity and history' };
      case 'validation-logs':
        return { title: 'Validation Logs', subtitle: 'History of your email server validations' };
      case 'smtp':
        return { title: 'Email Accounts', subtitle: 'Configure sending accounts and server settings' };
      case 'login-control':
        return { title: 'Settings', subtitle: 'Manage your security, sessions, and preferences' };
      default:
        return { title: 'CampSec Workspace', subtitle: 'Manage your email campaigns' };
    }
  };

  const header = renderHeaderDetails();

  // Show beautiful loading screen if:
  // - Session is still checking (isAuthenticated is null) OR
  // - We are authenticated but the data loading is still in progress OR
  // - Minimum 2s animation duration hasn't finished yet
  const shouldShowLoader = 
    isAuthenticated === null || 
    !minimumLoadingDone || 
    (isAuthenticated === true && isLoading === true);

  if (shouldShowLoader) {
    return <SleekLoader theme={theme} />;
  }

  const replyNotifications = notifications.filter(n => {
    if (!n || n.isRead) return false;
    const itemEmail = n.recipientEmail?.trim().toLowerCase();
    const activeEmail = smtpSettings?.gmailAddress?.trim().toLowerCase();
    
    // If notification has a specified recipient, filter to active if configured
    if (itemEmail && activeEmail) {
      return itemEmail === activeEmail;
    }
    return true; // Show all general or preset notifications
  });

  return (
    <>
      {isAuthenticated ? (
        <div className={`flex flex-col bg-[#0a0a0a] h-[100dvh] overflow-hidden text-gray-300 antialiased font-sans ${theme === 'light' ? 'theme-light' : 'theme-dark'}`} id="app-root-layout">
      {/* Top Navigation Bar */}
      <header className="h-16 shrink-0 bg-[#111111] border-b border-neutral-800 flex items-center justify-between px-4 sm:px-6 sticky top-0 z-50">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <motion.div
              id="top-logo-container"
              whileHover={isLogoActive ? undefined : { scale: 1.05 }}
              animate={isLogoActive ? {
                scale: [1, 1.45, 0.9, 1.15, 1],
                rotate: [0, 20, -20, 380, 360],
                boxShadow: [
                  "0 0 0px rgba(220, 38, 38, 0)",
                  "0 0 35px rgba(220, 38, 38, 0.95)",
                  "0 0 15px rgba(220, 38, 38, 0.5)",
                  "0 0 0px rgba(220, 38, 38, 0)"
                ]
              } : {
                scale: 1,
                rotate: 0,
                boxShadow: "0 0 0px rgba(220, 38, 38, 0)"
              }}
              transition={isLogoActive ? {
                duration: 1.3,
                ease: "easeInOut"
              } : {
                duration: 0.3
              }}
              className="w-8 h-8 rounded bg-red-600 flex items-center justify-center text-white shadow-sm overflow-hidden relative cursor-pointer"
            >
              <motion.div
                animate={isLogoActive ? {
                  scale: [1, 1.25, 1],
                  rotate: [0, 720],
                  x: 0,
                  y: 0,
                } : {
                  x: [0, 10, -10, 0],
                  y: [0, -10, 10, 0],
                  rotate: [0, 360],
                  opacity: [1, 0.8, 1],
                }}
                transition={isLogoActive ? {
                  duration: 1.3,
                  ease: "easeInOut"
                } : {
                  duration: 1.2,
                  repeat: Infinity,
                  repeatDelay: 1.8, // 1.2 + 1.8 = 3 sec cycle
                  ease: "anticipate"
                }}
                className="flex items-center justify-center"
              >
                <Send className="w-4.5 h-4.5 text-white -rotate-12" />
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
            </motion.div>
            <div className="flex flex-col">
              <motion.span 
                animate={isLogoActive ? {
                  scale: [1, 1.12, 0.96, 1.05, 1],
                  color: ["#ffffff", "#ef4444", "#ffffff"]
                } : {
                  scale: 1,
                  color: "#ffffff"
                }}
                transition={{ duration: 1.1, ease: "easeInOut" }}
                className="text-white font-black text-xl tracking-tighter uppercase font-title leading-tight"
              >
                CampSec
              </motion.span>
            </div>
          </div>
          <button 
            onClick={() => setIsSidebarOpen(!isSidebarOpen)}
            className="p-2 text-neutral-400 hover:text-white rounded-lg hover:bg-neutral-800 transition-all active:scale-95"
          >
            {isSidebarOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>

        <div className="flex items-center gap-3 sm:gap-4">
          <StatusBadge />

          {/* New Interactive Notifications Bell Dropdown */}
          <div className="relative">
            <button 
              id="header-notification-bell"
              onClick={() => {
                setIsNotificationsOpen(!isNotificationsOpen);
                setIsProfileOpen(false);
              }} 
              className={`relative p-2 rounded-lg transition-all active:scale-95 flex items-center justify-center focus:outline-none ${
                theme === 'light'
                  ? 'text-slate-500 hover:text-slate-900 hover:bg-slate-100'
                  : 'text-neutral-400 hover:text-white hover:bg-neutral-800'
              }`}
              title="Notifications"
            >
              <Bell className="w-5 h-5" />
              {replyNotifications.filter(n => !n.isRead).length > 0 && (
                <span className={`absolute top-1 right-1 w-2.5 h-2.5 bg-violet-500 rounded-full border-2 ${
                  theme === 'light' ? 'border-white' : 'border-neutral-900'
                } animate-pulse`} />
              )}
            </button>

            {isNotificationsOpen && (
              <>
                <div className="fixed inset-0 z-40" onClick={() => setIsNotificationsOpen(false)}></div>
                <div className={`absolute right-0 mt-2 w-80 sm:w-96 border rounded-xl shadow-2xl py-2 z-50 ${
                  theme === 'light'
                    ? 'bg-white border-slate-200 text-slate-800 shadow-slate-200/50'
                    : 'bg-neutral-900 border-neutral-800 text-neutral-200 shadow-black'
                }`}>
                  <div className={`px-4 py-3 border-b flex justify-between items-center ${
                    theme === 'light' ? 'border-slate-100' : 'border-neutral-800'
                  }`}>
                    <div>
                      <h4 className={`text-sm font-bold uppercase tracking-wider ${
                        theme === 'light' ? 'text-slate-900' : 'text-white'
                      }`}>Notifications</h4>
                      <p className={`text-[10px] font-medium ${
                        theme === 'light' ? 'text-slate-500' : 'text-neutral-500'
                      }`}>
                        {replyNotifications.length} unread response{replyNotifications.length !== 1 ? 's' : ''}
                      </p>
                    </div>
                    <div className="flex gap-2">
                      {replyNotifications.length > 0 && (
                        <button 
                          onClick={handleMarkAllNotificationsAsRead}
                          className="text-[10px] text-violet-500 hover:text-violet-600 font-bold uppercase tracking-wider transition-colors"
                        >
                          Mark all read
                        </button>
                      )}
                      {replyNotifications.length > 0 && (
                        <button 
                          onClick={handleClearNotifications}
                          className="text-[10px] text-red-500 hover:text-red-600 font-bold uppercase tracking-wider transition-colors ml-1"
                        >
                          Clear
                        </button>
                      )}
                    </div>
                  </div>

                  <div className={`max-h-80 overflow-y-auto custom-scrollbar divide-y ${
                    theme === 'light' ? 'divide-slate-100' : 'divide-neutral-800/50'
                  }`}>
                    {replyNotifications.length === 0 ? (
                      <div className="p-8 text-center text-neutral-500">
                        <Bell className={`w-8 h-8 mx-auto mb-2 opacity-55 ${
                          theme === 'light' ? 'text-slate-300' : 'text-neutral-700'
                        }`} />
                        <p className={`text-[10px] font-mono tracking-widest ${
                          theme === 'light' ? 'text-slate-400' : 'text-neutral-500'
                        }`}>NO NEW REPLIES</p>
                      </div>
                    ) : (
                      replyNotifications.map(notif => {
                        const IconComponent = MessageSquare;
                        const iconColor = theme === 'light'
                          ? 'text-violet-600 bg-violet-50 border-violet-100'
                          : 'text-violet-400 bg-violet-500/10 border-violet-500/20';

                        return (
                          <div 
                            key={notif.id}
                            onClick={() => handleMarkNotificationAsRead(notif.id)}
                            className={`p-3.5 transition-colors flex items-start gap-3 cursor-pointer relative ${
                              theme === 'light'
                                ? `hover:bg-slate-50/80 ${!notif.isRead ? 'bg-violet-50/30' : ''}`
                                : `hover:bg-neutral-800/40 ${!notif.isRead ? 'bg-violet-950/20' : ''}`
                            }`}
                          >
                            {!notif.isRead && (
                              <span className="absolute left-2.5 top-1/2 -translate-y-1/2 w-1.5 h-1.5 bg-violet-500 rounded-full" />
                            )}
                            <div className={`w-8 h-8 rounded-full flex items-center justify-center border shrink-0 ${iconColor} ml-1.5`}>
                              <IconComponent className="w-4 h-4" />
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className={`text-xs ${
                                theme === 'light' ? 'text-slate-900' : 'text-white'
                              } ${!notif.isRead ? 'font-bold' : 'font-normal'}`}>
                                {notif.title}
                              </p>
                              <p className={`text-[11px] mt-0.5 line-clamp-2 leading-relaxed ${
                                theme === 'light' ? 'text-slate-600' : 'text-neutral-400'
                              }`}>
                                {notif.message}
                              </p>
                              <p className={`text-[9px] font-mono mt-1 ${
                                theme === 'light' ? 'text-slate-400' : 'text-neutral-500'
                              }`}>
                                {new Date(notif.timestamp).toLocaleTimeString([], { hour12: true })}
                              </p>
                            </div>
                          </div>
                        )
                      })
                    )}
                  </div>
                </div>
              </>
            )}
          </div>
          
          <div className="relative">
            <button 
              onClick={() => {
                setIsProfileOpen(!isProfileOpen);
                setIsNotificationsOpen(false);
              }} 
              className="flex items-center gap-2 focus:outline-none ml-1"
            >
              <div className="relative">
                <img 
                  src={smtpSettings.senderAvatar || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&q=80&w=150'} 
                  alt={smtpSettings.senderName || 'User Profile'}
                  className={`w-8 h-8 rounded-full object-cover border ${
                    theme === 'light' ? 'border-slate-200' : 'border-neutral-700'
                  }`}
                  referrerPolicy="no-referrer"
                />
                <span className={`absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full border-2 ${
                  theme === 'light' ? 'border-white' : 'border-[#111111]'
                } ${
                  isConnected ? 'bg-emerald-500' : 'bg-red-500'
                }`} />
              </div>
            </button>

            {isProfileOpen && (
              <>
                <div className="fixed inset-0 z-40" onClick={() => setIsProfileOpen(false)}></div>
                <div className={`absolute right-0 mt-2 w-56 border rounded-xl shadow-2xl py-2 z-50 ${
                  theme === 'light'
                    ? 'bg-white border-slate-200 text-slate-800'
                    : 'bg-neutral-900 border-neutral-800 text-neutral-200'
                }`}>
                  <div className={`px-4 py-3 border-b mb-2 ${
                    theme === 'light' ? 'border-slate-200' : 'border-neutral-800'
                  }`}>
                    <p className={`text-sm font-medium truncate ${
                      theme === 'light' ? 'text-slate-900 font-semibold' : 'text-white'
                    }`}>{smtpSettings.senderName || 'Not Configured'}</p>
                    <p className={`text-xs truncate mt-0.5 ${
                      theme === 'light' ? 'text-slate-500' : 'text-neutral-500'
                    }`}>{smtpSettings.gmailAddress || 'No email'}</p>
                  </div>
                  <button 
                    onClick={() => { setActiveTab('smtp'); setIsProfileOpen(false); setIsSidebarOpen(false); }}
                    className={`w-full text-left px-4 py-2.5 text-sm transition-colors flex items-center gap-2.5 ${
                      theme === 'light'
                        ? 'text-slate-700 hover:text-slate-900 hover:bg-slate-50'
                        : 'text-neutral-300 hover:text-white hover:bg-neutral-800'
                    }`}
                  >
                    <Settings className="w-4 h-4 text-neutral-400" />
                    SMTP Configuration
                  </button>
                  <button 
                    onClick={() => { setActiveTab('login-control'); setIsProfileOpen(false); setIsSidebarOpen(false); }}
                    className={`w-full text-left px-4 py-2.5 text-sm transition-colors flex items-center gap-2.5 ${
                      theme === 'light'
                        ? 'text-slate-700 hover:text-slate-900 hover:bg-slate-50'
                        : 'text-neutral-300 hover:text-white hover:bg-neutral-800'
                    }`}
                  >
                    <ShieldCheck className="w-4 h-4 text-neutral-400" />
                    {userRole === 'admin' ? 'Settings & Login Control' : 'API Credentials'}
                  </button>
                  <button 
                    onClick={() => { setActiveTab('dashboard'); setIsProfileOpen(false); setIsSidebarOpen(false); }}
                    className={`w-full text-left px-4 py-2.5 text-sm transition-colors flex items-center gap-2.5 ${
                      theme === 'light'
                        ? 'text-slate-700 hover:text-slate-900 hover:bg-slate-50'
                        : 'text-neutral-300 hover:text-white hover:bg-neutral-800'
                    }`}
                  >
                    <LayoutDashboard className="w-4 h-4 text-neutral-400" />
                    Dashboard
                  </button>
                  <button 
                    onClick={handleLogout}
                    className={`w-full text-left px-4 py-2.5 text-sm transition-colors flex items-center gap-2.5 border-t mt-1 ${
                      theme === 'light'
                        ? 'text-red-500 hover:text-red-600 hover:bg-slate-50 border-slate-100'
                        : 'text-red-400 hover:text-red-300 hover:bg-neutral-800 border-neutral-800'
                    }`}
                  >
                    <LogOut className="w-4 h-4" />
                    Terminate Session
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </header>

      <div className="flex flex-1 overflow-hidden relative">
        {/* Mobile Background Scrim overlay with fluid Framer Motion fade */}
        <AnimatePresence>
          {isMobile && isSidebarOpen && (
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
              className="md:hidden fixed inset-0 bg-overlay-scrim z-30 cursor-pointer"
              onClick={() => setIsSidebarOpen(false)}
            />
          )}
        </AnimatePresence>

        {/* Unified Slide-out Sidebar - slides elegantly on both mobile and desktop from left to right */}
        <div 
          className={`
            md:absolute fixed inset-y-0 left-0 z-40 bg-[#111111] h-full w-64 pt-16 md:pt-0
            transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)]
            ${isSidebarOpen ? 'translate-x-0 border-r border-neutral-800 shadow-2xl' : '-translate-x-full border-r-0'}
            shrink-0
          `}
        >
          <div className="w-64 h-full">
            <Sidebar 
              activeTab={activeTab} 
              setActiveTab={(tab: string) => {
                setActiveTab(tab);
                // Auto-close overlay drawer on mobile/tablet views only
                if (window.innerWidth < 768) {
                  setIsSidebarOpen(false);
                }
              }} 
              smtpSettings={smtpSettings}
              isConnected={isConnected && smtpSettings.gmailAddress !== 'marketing@redline.io' ? isConnected : true}
              theme={theme}
              toggleTheme={toggleTheme}
              onLogout={handleLogout}
              userRole={userRole}
            />
          </div>
        </div>

        {/* Main viewport area - smoothly glides horizontally on desktop to give room without crushing columns */}
        <motion.main
          id="main-scroll-container"
          initial={false}
          animate={{
            paddingLeft: isMobile ? '1rem' : (isSidebarOpen ? '18rem' : '2rem'),
            paddingRight: isMobile ? '1rem' : '2rem',
          }}
          transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
          className="flex-1 w-full min-w-0 overflow-y-auto px-4 sm:px-6 md:px-8 py-6 flex flex-col gap-6 md:gap-8"
        >
          
          {/* Dynamic Inner View Switcher */}
          <section className="flex-1" id="app-viewport-screen-panel">
            <AnimatePresence mode="wait">
              <motion.div
                key={activeTab}
                initial={{ opacity: 0, filter: 'blur(8px)', y: 20 }}
                animate={{ opacity: 1, filter: 'blur(0px)', y: 0 }}
                exit={{ opacity: 0, filter: 'blur(8px)', y: -20 }}
                transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
                className="h-full"
              >
                {(!isConnected && activeTab !== 'smtp' && activeTab !== 'login-control' && activeTab !== 'setup-guide') ? (
                  <div className="flex flex-col items-center justify-center h-full max-w-md mx-auto text-center px-4 py-16" id="smtp-lock-screen">
                    <div className="w-16 h-16 bg-red-500/10 text-red-500 rounded-2xl flex items-center justify-center border border-red-500/20 mb-6 shadow-lg shadow-red-500/5 animate-pulse">
                      <Lock className="w-8 h-8" />
                    </div>
                    <h2 className={`text-xl font-bold tracking-tight ${theme === 'light' ? 'text-slate-950' : 'text-white'}`}>SMTP Handshake Required</h2>
                    <p className={`text-sm mt-2 leading-relaxed ${theme === 'light' ? 'text-slate-600' : 'text-neutral-400'}`}>
                      {userRole === 'user'
                        ? "Please configure your outgoing SMTP server and verify the connection handshake to unlock campaigns, validator, and outreach dashboards."
                        : "You must successfully configure and verify your outgoing SMTP server credentials to unlock outreach, validation, and analytics features."
                      }
                    </p>
                    <button
                      onClick={() => setActiveTab('smtp')}
                      className="mt-6 px-5 py-2.5 bg-red-600 hover:bg-red-500 text-white text-sm font-medium rounded-lg shadow-lg shadow-red-600/10 transition-all flex items-center gap-2 border border-red-500/30 cursor-pointer"
                    >
                      <Settings className="w-4 h-4" />
                      Configure SMTP Server
                    </button>
                  </div>
                ) : (
                  <>
                    {activeTab === 'dashboard' && (
                      <Dashboard 
                        campaigns={campaigns} 
                        logs={logs} 
                        setActiveTab={setActiveTab} 
                      />
                    )}

                    {activeTab === 'compose' && (
                      <Compose 
                        templates={templates}
                        onSaveCampaign={handleSaveCampaign}
                        onAddSendLogs={handleAddSendLogs}
                        onUpdateCampaignProgress={handleUpdateCampaignProgress}
                        onStartCampaignSend={(campaign) => triggerCampaignSend(campaign)}
                        senderName={smtpSettings.senderName}
                        smtpSettings={smtpSettings}
                        addToast={addToast}
                        fetchWithAuth={fetchWithAuth}
                        campaignTags={campaignTags}
                        onAddTag={handleAddTag}
                        onDeleteTag={handleDeleteTag}
                        onRenameTag={handleRenameTag}
                        showConfirm={showConfirm}
                        prefillEmails={composePrefillEmails}
                        onClearPrefill={() => setComposePrefillEmails([])}
                        prefillBody={composePrefillBody}
                        onClearPrefillBody={() => setComposePrefillBody('')}
                        userRole={userRole}
                        logs={logs}
                      />
                    )}

                    {activeTab === 'campaigns' && (
                      <Campaigns 
                        campaigns={campaigns}
                        templates={templates}
                        onAddCampaign={handleSaveCampaign}
                        onDeleteCampaign={handleDeleteCampaign}
                        onDeleteCampaignsByTag={handleDeleteCampaignsByTag}
                        onStartCampaignSend={(id) => {
                          const camp = campaigns.find(c => c.id === id);
                          if (camp) triggerCampaignSend(camp);
                        }}
                        logs={logs}
                        campaignTags={campaignTags}
                        onDeleteTag={handleDeleteTag}
                        onRenameTag={handleRenameTag}
                        showConfirm={showConfirm}
                        sendingStatuses={sendingStatuses}
                        activeSendingCampaignId={activeSendingCampaignId}
                      />
                    )}

                    {activeTab === 'templates' && (
                      <Templates 
                        templates={templates}
                        onSaveTemplate={handleSaveTemplate}
                        onDeleteTemplate={handleDeleteTemplate}
                        onSeedTemplates={handleSeedTemplates}
                        addToast={addToast}
                        fetchWithAuth={fetchWithAuth}
                        userRole={userRole}
                      />
                    )}

                    {activeTab === 'messages' && (
                      userRole === 'user' ? (
                        <div className="flex flex-col items-center justify-center min-h-[70vh] px-4 py-8 max-w-4xl mx-auto" id="premium-lock-screen">
                          <div className="relative mb-6">
                            <div className="w-16 h-16 bg-amber-500/10 text-amber-500 rounded-2xl flex items-center justify-center border border-amber-500/20 shadow-lg shadow-amber-500/5">
                              <Crown className="w-8 h-8 animate-bounce" />
                            </div>
                            <span className="absolute -top-1 -right-1 flex h-3.5 w-3.5">
                              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                              <span className="relative inline-flex rounded-full h-3.5 w-3.5 bg-red-500 text-[8px] text-white font-bold items-center justify-center">!</span>
                            </span>
                          </div>

                          <div className="text-center max-w-xl mx-auto mb-8">
                            <h2 className={`text-2xl font-extrabold tracking-tight ${theme === 'light' ? 'text-slate-950' : 'text-white'}`}>
                              Premium Feature Locked
                            </h2>
                            <p className={`text-xs mt-2.5 leading-relaxed ${theme === 'light' ? 'text-slate-600' : 'text-neutral-400'}`}>
                              The <span className="font-semibold text-amber-500 uppercase">ACTIVE MESSAGES PORTAL</span> is reserved for CampSec Pro Workspace subscribers.
                            </p>
                          </div>

                          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 w-full mb-8">
                            {/* Left: What's Included Card */}
                            <div className={`p-6 rounded-2xl border ${
                              theme === 'light' ? 'bg-white border-slate-200' : 'bg-neutral-900 border-neutral-800'
                            }`}>
                              <h3 className={`text-xs uppercase tracking-wider font-bold mb-4 ${theme === 'light' ? 'text-slate-400' : 'text-neutral-500'}`}>
                                Unlock Pro Capabilities
                              </h3>
                              <ul className="space-y-4 text-xs text-left">
                                <li className="flex items-start gap-2.5">
                                  <span className="w-5 h-5 rounded-full bg-emerald-500/10 text-emerald-500 flex items-center justify-center shrink-0 mt-0.5">
                                    <Check className="w-3 h-3" />
                                  </span>
                                  <div>
                                    <span className={`font-semibold ${theme === 'light' ? 'text-slate-900' : 'text-white'}`}>Direct Custom SMTP Relays</span>
                                    <p className="text-neutral-500 text-[10px] mt-0.5">Hook up unlimited Gmail, SendGrid, Amazon SES, or Mailgun nodes.</p>
                                  </div>
                                </li>
                                <li className="flex items-start gap-2.5">
                                  <span className="w-5 h-5 rounded-full bg-emerald-500/10 text-emerald-500 flex items-center justify-center shrink-0 mt-0.5">
                                    <Check className="w-3 h-3" />
                                  </span>
                                  <div>
                                    <span className={`font-semibold ${theme === 'light' ? 'text-slate-900' : 'text-white'}`}>Active Messages Synchronizer</span>
                                    <p className="text-neutral-500 text-[10px] mt-0.5">Receive and categorize live incoming inbox responses and automate replies.</p>
                                  </div>
                                </li>
                                <li className="flex items-start gap-2.5">
                                  <span className="w-5 h-5 rounded-full bg-emerald-500/10 text-emerald-500 flex items-center justify-center shrink-0 mt-0.5">
                                    <Check className="w-3 h-3" />
                                  </span>
                                  <div>
                                    <span className={`font-semibold ${theme === 'light' ? 'text-slate-900' : 'text-white'}`}>Advanced API Access</span>
                                    <p className="text-neutral-500 text-[10px] mt-0.5">Generate REST secure authorization tokens for headless campaigns.</p>
                                  </div>
                                </li>
                              </ul>
                            </div>

                            {/* Right: Premium Activation Checkout form */}
                            <div className={`p-6 rounded-2xl border flex flex-col justify-between ${
                              theme === 'light' ? 'bg-white border-slate-200' : 'bg-neutral-900 border-neutral-800'
                            }`}>
                              <div>
                                <h3 className={`text-xs uppercase tracking-wider font-bold mb-1 ${theme === 'light' ? 'text-slate-400' : 'text-neutral-500'}`}>
                                  Activate Pro Pass
                                </h3>
                                <p className="text-[10px] text-neutral-500 mb-4">Strict secure sandbox checkout. No real money charged.</p>
                                
                                <div className="space-y-3">
                                  <div className="relative">
                                    <input 
                                      type="text" 
                                      placeholder="Cardholder Name" 
                                      className={`w-full text-xs px-3 py-2 rounded-lg border focus:outline-none focus:ring-1 focus:ring-amber-500 ${
                                        theme === 'light' ? 'bg-slate-50 border-slate-200 text-slate-800' : 'bg-neutral-950 border-neutral-800 text-white'
                                      }`}
                                      disabled
                                      value="Demo Administrator"
                                    />
                                  </div>
                                  <div className="relative">
                                    <CreditCard className="w-4 h-4 absolute right-3 top-2.5 text-neutral-500" />
                                    <input 
                                      type="text" 
                                      placeholder="Card Number" 
                                      className={`w-full text-xs px-3 py-2 rounded-lg border focus:outline-none focus:ring-1 focus:ring-amber-500 font-mono ${
                                        theme === 'light' ? 'bg-slate-50 border-slate-200 text-slate-800' : 'bg-neutral-950 border-neutral-800 text-white'
                                      }`}
                                      disabled
                                      value="•••• •••• •••• 4242"
                                    />
                                  </div>
                                </div>
                              </div>

                              <button
                                onClick={async () => {
                                  const id = 'upgrade_' + Math.floor(Math.random() * 1000000);
                                  const newNotif: AppNotification = {
                                    id,
                                    title: "Upgrade Request",
                                    message: `User ${userEmail || 'Demo User'} requested a Pro Workspace upgrade.`,
                                    type: 'success',
                                    isRead: false,
                                    timestamp: new Date().toISOString()
                                  };

                                  setNotifications(prev => [newNotif, ...prev]);
                                  saveToStorage('notifications', [newNotif, ...notifications]);

                                  try {
                                    await supabase.from('notifications').insert({
                                      id: newNotif.id,
                                      title: newNotif.title,
                                      message: newNotif.message,
                                      type: newNotif.type,
                                      isRead: newNotif.isRead,
                                      timestamp: newNotif.timestamp
                                    });
                                  } catch (e) {
                                    console.error('Failed to sync upgrade notification:', e);
                                  }

                                  addToast("Pro upgrade request sent! The administrator has been notified to approve your access.", "success");
                                }}
                                className="w-full mt-4 py-2.5 bg-gradient-to-r from-amber-500 to-red-600 hover:from-amber-400 hover:to-red-500 text-white text-xs font-bold rounded-lg transition-all shadow-lg shadow-amber-500/10 flex items-center justify-center gap-2 group cursor-pointer"
                              >
                                <span>Unlock Pro Access ($49/mo)</span>
                                <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
                              </button>
                            </div>
                          </div>

                          <div className="flex gap-4">
                            <button
                              onClick={() => setActiveTab('dashboard')}
                              className={`text-xs font-semibold px-4 py-2 rounded-lg transition-colors border ${
                                theme === 'light' ? 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100' : 'bg-neutral-800/50 border-neutral-800 text-neutral-300 hover:bg-neutral-800'
                              }`}
                            >
                              Return to Dashboard
                            </button>
                          </div>
                        </div>
                      ) : (
                        <Messages fetchWithAuth={fetchWithAuth} logs={logs} smtpSettings={smtpSettings} theme={theme} />
                      )
                    )}

                    {activeTab === 'logs' && userRole === 'admin' && (
                      <OutreachLogs 
                        logs={logs.filter(log => !isMXVerificationLog(log))} 
                        campaigns={campaigns}
                        onClearLogs={handleClearLogs} 
                        onRefreshLogs={handleRefreshLogs}
                        onDeleteLogs={handleDeleteLogs}
                        addToast={addToast}
                      />
                    )}

                    {activeTab === 'validation-logs' && userRole === 'admin' && (
                      <ValidationLogs 
                        logs={validationLogs} 
                        sendLogs={logs}
                        onClearValidLogs={() => handleClearValidationLogsFiltered(true)}
                        onClearInvalidLogs={() => handleClearValidationLogsFiltered(false)}
                        onClearSendLogs={handleClearValidationSendLogs}
                        onDeleteValidationLogs={handleDeleteValidationLogs}
                      />
                    )}

                    {activeTab === 'smtp' && (
                      <SMTPConfig 
                        smtpSettings={smtpSettings}
                        onSaveSMTPSettings={handleSaveSMTPSettings}
                        isConnected={isConnected}
                        setIsConnected={setIsConnected}
                        addToast={addToast}
                        fetchWithAuth={fetchWithAuth}
                        showConfirm={showConfirm}
                        userRole={userRole}
                      />
                    )}

                    {activeTab === 'mx-valid' && (
                      <MXValidator 
                        templates={templates}
                        smtpSettings={smtpSettings}
                        onAddSendLogs={handleAddSendLogs}
                        onSaveCampaign={handleSaveCampaign}
                        onAddValidationLogs={handleAddValidationLogs}
                        addToast={addToast}
                        fetchWithAuth={fetchWithAuth}
                        onForwardToCompose={handleForwardToCompose}
                        theme={theme}
                        apiUsage={apiUsage}
                        validationLogs={validationLogs}
                        userRole={userRole}
                      />
                    )}

                    {activeTab === 'login-control' && (
                      <SettingsControl
                        theme={theme}
                        onLogout={handleLogout}
                        addToast={addToast}
                        fetchWithAuth={fetchWithAuth}
                        userRole={userRole}
                        logs={logs}
                        validationLogs={validationLogs}
                        apiUsage={apiUsage}
                        onClearLogs={handleClearLogs}
                        onClearValidationSendLogs={handleClearValidationSendLogs}
                        onClearValidationLogsFiltered={handleClearValidationLogsFiltered}
                      />
                    )}

                    {activeTab === 'setup-guide' && (
                      <SetupGuide
                        theme={theme}
                        userRole={userRole}
                        onGoToSmtp={() => setActiveTab('smtp')}
                        onGoToKeys={() => setActiveTab('login-control')}
                      />
                    )}
                  </>
                )}
              </motion.div>
            </AnimatePresence>
          </section>

          {/* Global sticky footer banner */}
          <footer className="py-4 border-t border-neutral-800 text-[10px] text-neutral-500 shrink-0 font-sans flex flex-col sm:flex-row justify-between items-center gap-3 mt-8">
            <span className="text-center sm:text-left">© 2026 CampSec. All rights reserved.</span>
          </footer>

          <AIChatAssistant 
            fetchWithAuth={fetchWithAuth} 
            theme={theme} 
            addToast={addToast} 
            onForwardToComposeBody={handleForwardToComposeBody}
            isConnected={isConnected && smtpSettings.gmailAddress !== 'marketing@redline.io' ? isConnected : true}
            userRole={userRole}
          />
          <ConfirmationModal
            isOpen={confirmModal.isOpen}
            onClose={() => setConfirmModal(prev => ({ ...prev, isOpen: false }))}
            onConfirm={confirmModal.onConfirm}
            title={confirmModal.title}
            message={confirmModal.message}
            confirmText={confirmModal.confirmText}
            variant={confirmModal.variant}
          />
        </motion.main>
      </div>
    </div>
      ) : (
        <Login 
          theme={theme}
          toggleTheme={toggleTheme}
          onLogin={(role, email) => {
            setIsAuthenticated(true);
            setUserRole(role as 'admin' | 'user');
            setUserEmail(email || '');
            localStorage.setItem('isAuthenticated', 'true');
            localStorage.setItem('userRole', role);
            localStorage.setItem('userEmail', email || '');
            addToast(`Authentication Handshake Verified. Welcome back, ${role === 'admin' ? 'Admin' : 'User'}.`, 'success');
          }} 
        />
      )}

      <Toasts toasts={toasts} removeToast={removeToast} />

      <AnimatePresence>
        {isLoggingOut && (
          <motion.div
            key="logout-overlay-global"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.4, ease: 'easeInOut' }}
            className={`fixed inset-0 z-[10000] flex flex-col items-center justify-center gap-4 ${
              theme === 'light' ? 'bg-white text-slate-800' : 'bg-[#0a0a0a] text-white'
            }`}
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ delay: 0.05, duration: 0.25 }}
              className="flex flex-col items-center gap-3 text-center"
            >
              <div className="relative w-10 h-10">
                <span className={`absolute inset-0 rounded-full border-2 ${
                  theme === 'light' ? 'border-slate-200' : 'border-neutral-800'
                }`} />
                <motion.span
                  className="absolute inset-0 rounded-full border-2 border-t-red-500 border-l-transparent border-r-transparent border-b-transparent"
                  animate={{ rotate: 360 }}
                  transition={{ repeat: Infinity, duration: 0.8, ease: 'linear' }}
                />
              </div>
              <p className={`text-xs font-semibold font-mono tracking-wider uppercase mt-2 ${
                theme === 'light' ? 'text-slate-600' : 'text-neutral-300'
              }`}>
                Securing session...
              </p>
              <p className={`text-[10px] font-medium font-sans ${
                theme === 'light' ? 'text-slate-400' : 'text-neutral-500'
              }`}>
                Safe sign-out in progress. Goodbye.
              </p>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
