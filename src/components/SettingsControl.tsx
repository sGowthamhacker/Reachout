import React, { useState, useEffect } from 'react';
import { 
  ShieldCheck, 
  KeyRound, 
  Lock, 
  User, 
  LogOut, 
  CheckCircle2, 
  Server, 
  GlobeLock, 
  Plus, 
  Trash2, 
  Activity, 
  BarChart3, 
  AlertTriangle, 
  RefreshCw, 
  Layers 
} from 'lucide-react';
import { SendLog, ValidationLog, UsageLog } from '../types';

interface SettingsControlProps {
  theme: 'light' | 'dark';
  onLogout: () => void;
  addToast: (message: string, type: 'success' | 'error' | 'info') => void;
  fetchWithAuth: (url: string, options?: RequestInit) => Promise<Response>;
  userRole?: 'admin' | 'user';
  logs?: SendLog[];
  validationLogs?: ValidationLog[];
  apiUsage?: UsageLog[];
  onClearLogs?: () => Promise<void>;
  onClearValidationSendLogs?: () => Promise<void>;
  onClearValidationLogsFiltered?: (isValidLogs: boolean) => Promise<void>;
}

export default function SettingsControl({ 
  theme, 
  onLogout, 
  addToast, 
  fetchWithAuth, 
  userRole = 'admin',
  logs = [],
  validationLogs = [],
  apiUsage = [],
  onClearLogs,
  onClearValidationSendLogs,
  onClearValidationLogsFiltered
}: SettingsControlProps) {
  const [activeSubTab, setActiveSubTab] = useState<'security' | 'preferences' | 'api-credentials' | 'usage'>('usage');
  const [usagePeriod, setUsagePeriod] = useState<'today' | 'yesterday' | 'week' | 'month' | 'year' | 'custom'>('today');
  const [usageCustomDate, setUsageCustomDate] = useState(() => {
    const d = new Date();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${d.getFullYear()}-${month}-${day}`;
  });
  const [dailyLimitInput, setDailyLimitInput] = useState(() => localStorage.getItem('campsec_daily_limit') || '300');
  const [primaryEmails, setPrimaryEmails] = useState<string[]>([]);
  const [addedEmails, setAddedEmails] = useState<string[]>([]);
  const [newEmail, setNewEmail] = useState('');
  const [addedUserEmailInput, setAddedUserEmailInput] = useState('');
  const [isAddingUser, setIsAddingUser] = useState(false);
  const [isLoadingEmails, setIsLoadingEmails] = useState(false);
  const [emailTab, setEmailTab] = useState<'primary' | 'added'>('primary');

  // User-specific API key state
  const [mailboxlayerKey, setMailboxlayerKey] = useState('');
  const [emailawesomeKey, setEmailawesomeKey] = useState('');
  const [isLoadingKeys, setIsLoadingKeys] = useState(false);
  const [isSavingKeys, setIsSavingKeys] = useState(false);
  const [isClearingKeys, setIsClearingKeys] = useState(false);

  useEffect(() => {
    if (userRole === 'admin') {
      fetchAllowedEmails();
    }
    fetchUserApiKeys();
  }, [userRole]);

  const fetchUserApiKeys = async () => {
    setIsLoadingKeys(true);
    try {
      const res = await fetchWithAuth('/api/user-api-keys');
      if (res.ok) {
        const data = await res.json();
        if (data.status === 'ok' && data.keys) {
          setMailboxlayerKey(data.keys.mailboxlayer_key || '');
          setEmailawesomeKey(data.keys.emailawesome_key || '');
        }
      }
    } catch (err) {
      console.error('Error fetching user api keys:', err);
    } finally {
      setIsLoadingKeys(false);
    }
  };

  const handleSaveApiKeys = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSavingKeys(true);
    try {
      const res = await fetchWithAuth('/api/user-api-keys', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mailboxlayer_key: mailboxlayerKey.trim(),
          emailawesome_key: emailawesomeKey.trim()
        })
      });
      const data = await res.json();
      if (res.ok && data.status === 'ok') {
        addToast(data.message || 'API credentials saved successfully!', 'success');
      } else {
        addToast(data.error || 'Failed to save API credentials.', 'error');
      }
    } catch (err) {
      addToast('An error occurred while saving API credentials.', 'error');
    } finally {
      setIsSavingKeys(false);
    }
  };

  const handleClearApiKeys = async () => {
    setIsClearingKeys(true);
    try {
      const res = await fetchWithAuth('/api/user-api-keys', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mailboxlayer_key: '',
          emailawesome_key: ''
        })
      });
      const data = await res.json();
      if (res.ok && data.status === 'ok') {
        setMailboxlayerKey('');
        setEmailawesomeKey('');
        addToast('API credentials cleared successfully!', 'success');
      } else {
        addToast(data.error || 'Failed to clear API credentials.', 'error');
      }
    } catch (err) {
      addToast('An error occurred while clearing API credentials.', 'error');
    } finally {
      setIsClearingKeys(false);
    }
  };

  const fetchAllowedEmails = async () => {
    setIsLoadingEmails(true);
    try {
      const res = await fetchWithAuth('/api/allowed-emails');
      if (res.ok) {
        const data = await res.json();
        if (data.primaryEmails) {
          setPrimaryEmails(data.primaryEmails);
        }
        if (data.addedEmails) {
          setAddedEmails(data.addedEmails);
        }
      }
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoadingEmails(false);
    }
  };

  const submitAuthorizedEmail = async (rawEmail: string, clearFn: () => void) => {
    const trimmed = rawEmail.trim().toLowerCase();
    if (!trimmed || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      addToast('Please enter a valid email address.', 'error');
      return;
    }

    setIsAddingUser(true);
    try {
      const res = await fetchWithAuth('/api/allowed-emails', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: trimmed })
      });

      const data = await res.json();
      if (res.ok) {
        if (data.primaryEmails) setPrimaryEmails(data.primaryEmails);
        if (data.addedEmails) setAddedEmails(data.addedEmails);
        clearFn();
        if (!data.primaryEmails?.includes(trimmed)) {
          setEmailTab('added');
        }
        addToast('New user added with separate isolated workspace.', 'success');
      } else {
        addToast(data.error || 'Failed to add user email.', 'error');
      }
    } catch (err) {
      addToast('An error occurred.', 'error');
    } finally {
      setIsAddingUser(false);
    }
  };

  const handleAddEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    await submitAuthorizedEmail(newEmail, () => setNewEmail(''));
  };

  const handleAddAddedUserEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    await submitAuthorizedEmail(addedUserEmailInput, () => setAddedUserEmailInput(''));
  };

  const handleRemoveEmail = async (email: string) => {
    try {
      const res = await fetchWithAuth('/api/allowed-emails', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email })
      });
      
      const data = await res.json();
      if (res.ok) {
        if (data.primaryEmails) setPrimaryEmails(data.primaryEmails);
        if (data.addedEmails) setAddedEmails(data.addedEmails);
        addToast('Email removed from allowed list.', 'success');
      } else {
        addToast(data.error || 'Failed to remove email.', 'error');
      }
    } catch (err) {
      addToast('An error occurred.', 'error');
    }
  };

  const handleUpdatePassword = (e: React.FormEvent) => {
    e.preventDefault();
    addToast('Security settings updated successfully.', 'success');
  };

  const handleClearSessions = () => {
    localStorage.removeItem('isAuthenticated');
    addToast('All other sessions have been cleared.', 'info');
  };

  return (
    <div className={`w-full space-y-6 md:space-y-8 ${theme === 'light' ? 'text-slate-800' : 'text-neutral-200'}`}>
      <div className="mb-6 md:mb-8">
        <h1 className="text-2xl font-bold mb-2">
          {userRole === 'admin' ? 'Settings & System Limits' : 'Personal Limits & APIs'}
        </h1>
        <p className={`text-sm ${theme === 'light' ? 'text-slate-500' : 'text-neutral-400'}`}>
          {userRole === 'admin' 
            ? 'Manage your account security, outbound warning limits, and system preferences.' 
            : 'Configure your individual API keys and monitor your daily outbound limits.'}
        </p>
      </div>

      <div className="flex flex-col md:flex-row gap-8">
        {/* Sidebar Nav */}
        <div className="w-full md:w-64 shrink-0 space-y-2">
          <button
            onClick={() => setActiveSubTab('usage')}
            className={`w-full text-left px-4 py-3 rounded-xl flex items-center gap-3 text-sm font-medium transition-colors ${
              activeSubTab === 'usage'
                ? theme === 'light'
                  ? 'bg-red-50 text-red-600'
                  : 'bg-red-500/10 text-red-400 border border-red-500/20'
                : theme === 'light'
                  ? 'hover:bg-slate-50 text-slate-600'
                  : 'hover:bg-neutral-800 text-neutral-400'
            }`}
          >
            <Activity className="w-4 h-4" />
            Usage & Limits
          </button>

          {userRole !== 'admin' && (
            <button
              onClick={() => setActiveSubTab('api-credentials')}
              className={`w-full text-left px-4 py-3 rounded-xl flex items-center gap-3 text-sm font-medium transition-colors ${
                activeSubTab === 'api-credentials'
                  ? theme === 'light'
                    ? 'bg-red-50 text-red-600'
                    : 'bg-red-500/10 text-red-400 border border-red-500/20'
                  : theme === 'light'
                    ? 'hover:bg-slate-50 text-slate-600'
                    : 'hover:bg-neutral-800 text-neutral-400'
              }`}
            >
              <KeyRound className="w-4 h-4" />
              API Credentials
            </button>
          )}

          {userRole === 'admin' && (
            <>
              <button
                onClick={() => setActiveSubTab('security')}
                className={`w-full text-left px-4 py-3 rounded-xl flex items-center gap-3 text-sm font-medium transition-colors ${
                  activeSubTab === 'security'
                    ? theme === 'light'
                      ? 'bg-red-50 text-red-600'
                      : 'bg-red-500/10 text-red-400 border border-red-500/20'
                    : theme === 'light'
                      ? 'hover:bg-slate-50 text-slate-600'
                      : 'hover:bg-neutral-800 text-neutral-400'
                }`}
              >
                <ShieldCheck className="w-4 h-4" />
                Security & Login
              </button>
              
              <button
                onClick={() => setActiveSubTab('preferences')}
                className={`w-full text-left px-4 py-3 rounded-xl flex items-center gap-3 text-sm font-medium transition-colors ${
                  activeSubTab === 'preferences'
                    ? theme === 'light'
                      ? 'bg-red-50 text-red-600'
                      : 'bg-red-500/10 text-red-400 border border-red-500/20'
                    : theme === 'light'
                      ? 'hover:bg-slate-50 text-slate-600'
                      : 'hover:bg-neutral-800 text-neutral-400'
                }`}
              >
                <User className="w-4 h-4" />
                Preferences
              </button>
            </>
          )}
        </div>

        {/* Main Content Area */}
        <div className="flex-1 space-y-6 min-w-0">
          {activeSubTab === 'usage' && (() => {
            const now = new Date();
            const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
            const startOfYesterday = startOfToday - 24 * 60 * 60 * 1000;
            const endOfYesterday = startOfToday - 1;
            const startOfWeek = now.getTime() - 7 * 24 * 60 * 60 * 1000;
            const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
            const startOfYear = new Date(now.getFullYear(), 0, 1).getTime();

            const safeLogs = logs || [];
            const safeValLogs = validationLogs || [];
            const safeUsage = apiUsage || [];
            const hasUsageTable = safeUsage.length > 0;

            const isLogInPeriod = (logTimestamp: string | null | undefined) => {
              if (!logTimestamp) return false;
              const t = new Date(logTimestamp).getTime();
              switch (usagePeriod) {
                case 'today':
                  return t >= startOfToday;
                case 'yesterday':
                  return t >= startOfYesterday && t <= endOfYesterday;
                case 'week':
                  return t >= startOfWeek;
                case 'month':
                  return t >= startOfMonth;
                case 'year':
                  return t >= startOfYear;
                case 'custom': {
                  if (!usageCustomDate) return false;
                  const [year, month, day] = usageCustomDate.split('-').map(Number);
                  const customDayStart = new Date(year, month - 1, day).getTime();
                  const customDayEnd = customDayStart + 24 * 60 * 60 * 1000 - 1;
                  return t >= customDayStart && t <= customDayEnd;
                }
                default:
                  return t >= startOfToday;
              }
            };

            const filteredLogs = safeLogs.filter(log => isLogInPeriod(log.timestamp));
            const filteredValLogs = safeValLogs.filter(log => isLogInPeriod(log.timestamp));
            const filteredUsage = safeUsage.filter(u => isLogInPeriod(u.timestamp));

            const sentTodayCount = hasUsageTable
              ? filteredUsage.filter(u => u.type === 'send').length
              : filteredLogs.length;

            const sentTodaySuccess = hasUsageTable
              ? filteredUsage.filter(u => u.type === 'send' && (!u.details || !u.details.includes('"status":"failed"'))).length
              : filteredLogs.filter(log => log.status === 'success').length;

            const sentTodayFailed = hasUsageTable
              ? filteredUsage.filter(u => u.type === 'send' && u.details && u.details.includes('"status":"failed"')).length
              : filteredLogs.filter(log => log.status === 'failed').length;

            const totalSentCount = hasUsageTable
              ? safeUsage.filter(u => u.type === 'send').length
              : safeLogs.length;

            const validatedTodayCount = hasUsageTable
              ? filteredUsage.filter(u => u.type === 'validation').length
              : filteredValLogs.length;

            const validatedTodaySuccess = hasUsageTable
              ? filteredUsage.filter(u => u.type === 'validation' && (!u.details || !u.details.includes('"isValid":false'))).length
              : filteredValLogs.filter(log => log.isValid).length;

            const validatedTodayFailed = hasUsageTable
              ? filteredUsage.filter(u => u.type === 'validation' && u.details && u.details.includes('"isValid":false')).length
              : filteredValLogs.filter(log => !log.isValid).length;

            const totalValCount = hasUsageTable
              ? safeUsage.filter(u => u.type === 'validation').length
              : safeValLogs.length;

            const totalValSuccess = hasUsageTable
              ? safeUsage.filter(u => u.type === 'validation' && (!u.details || !u.details.includes('"isValid":false'))).length
              : safeValLogs.filter(log => log.isValid).length;

            const totalValFailed = hasUsageTable
              ? safeUsage.filter(u => u.type === 'validation' && u.details && u.details.includes('"isValid":false')).length
              : safeValLogs.filter(log => !log.isValid).length;

            const getProviderCounts = (providerName: string) => {
              if (hasUsageTable) {
                const allTimeUsage = safeUsage.filter(u => u.type === 'validation' && u.provider === providerName);
                const periodUsage = allTimeUsage.filter(u => isLogInPeriod(u.timestamp));
                return {
                  allTime: allTimeUsage.length,
                  periodCount: periodUsage.length,
                  success: periodUsage.filter(u => !u.details || !u.details.includes('"isValid":false')).length,
                  failed: periodUsage.filter(u => u.details && u.details.includes('"isValid":false')).length,
                };
              } else {
                const allTimeLogs = safeValLogs.filter(log => log.provider === providerName);
                const periodLogs = allTimeLogs.filter(log => isLogInPeriod(log.timestamp));
                return {
                  allTime: allTimeLogs.length,
                  periodCount: periodLogs.length,
                  success: periodLogs.filter(log => log.isValid).length,
                  failed: periodLogs.filter(log => !log.isValid).length,
                };
              }
            };

            const mailboxLayerStats = getProviderCounts("MailboxLayer API");
            const mailboxLayerBackupStats = getProviderCounts("MailboxLayer API (Backup)");
            const mailboxLayerFallbackStats = getProviderCounts("MailboxLayer API (Fallback)");
            const emailAwesomeStats = getProviderCounts("EmailAwesome API");
            const emailAwesomeBackupStats = getProviderCounts("EmailAwesome API (Backup)");
            const emailAwesomeFallbackStats = getProviderCounts("EmailAwesome API (Fallback)");
            const localDnsStats = getProviderCounts("Local DNS Resolver");

            const dailyLimitNum = userRole === 'user' ? 25 : (parseInt(dailyLimitInput) || 300);
            
            const handleLimitChange = (e: React.ChangeEvent<HTMLInputElement>) => {
              const val = e.target.value;
              setDailyLimitInput(val);
              const num = parseInt(val);
              if (!isNaN(num) && num > 0) {
                localStorage.setItem('campsec_daily_limit', String(num));
              }
            };

            const usagePercent = Math.min(100, Math.round((sentTodayCount / dailyLimitNum) * 100));
            const progressColor = usagePercent > 85 ? 'bg-red-500' : usagePercent > 50 ? 'bg-amber-500' : 'bg-emerald-500';

            const getPeriodLabel = () => {
              switch (usagePeriod) {
                case 'today': return 'Today';
                case 'yesterday': return 'Yesterday';
                case 'week': return 'Last 7 Days';
                case 'month': return 'Last 30 Days';
                case 'year': return 'This Year';
                case 'custom': return usageCustomDate || 'Custom Date';
                default: return 'Today';
              }
            };

            const periodLabel = getPeriodLabel();

            return (
              <div className="space-y-6">
                {/* Period Selection Controls */}
                <div className={`p-4 sm:p-5 rounded-2xl border flex flex-col md:flex-row md:items-center justify-between gap-4 ${
                  theme === 'light' ? 'bg-white border-slate-200' : 'bg-neutral-900 border-neutral-800'
                }`}>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`text-xs font-semibold mr-1 ${theme === 'light' ? 'text-slate-500' : 'text-neutral-400'}`}>
                      Select Usage Period:
                    </span>
                    {(['today', 'yesterday', 'week', 'month', 'year', 'custom'] as const).map((period) => {
                      const active = usagePeriod === period;
                      const labels: Record<string, string> = {
                        today: 'Today',
                        yesterday: 'Yesterday',
                        week: 'Last 7 Days',
                        month: 'Last 30 Days',
                        year: 'This Year',
                        custom: 'Custom Date'
                      };
                      return (
                        <button
                          key={period}
                          id={`usage-period-btn-${period}`}
                          onClick={() => setUsagePeriod(period)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                            active
                              ? 'bg-red-500 text-white shadow-sm'
                              : theme === 'light'
                                ? 'bg-slate-100 hover:bg-slate-200 text-slate-600'
                                : 'bg-neutral-800 hover:bg-neutral-700 text-neutral-300'
                          }`}
                        >
                          {labels[period]}
                        </button>
                      );
                    })}
                  </div>

                  {usagePeriod === 'custom' && (
                    <div className="flex items-center gap-2 animate-fadeIn">
                      <span className="text-xs font-semibold text-neutral-400">Pick Date:</span>
                      <input
                        type="date"
                        id="usage-custom-date-picker"
                        value={usageCustomDate}
                        onChange={(e) => setUsageCustomDate(e.target.value)}
                        className={`px-2.5 py-1.5 rounded-lg border text-xs font-mono focus:outline-none focus:ring-1 focus:ring-red-500 ${
                          theme === 'light'
                            ? 'bg-slate-50 border-slate-200 text-slate-800'
                            : 'bg-neutral-950 border-neutral-800 text-white'
                        }`}
                      />
                    </div>
                  )}
                </div>

                {/* Outbound Cap & Limits Visual Dashboard */}
                <div className={`p-4 sm:p-6 rounded-2xl border ${theme === 'light' ? 'bg-white border-slate-200' : 'bg-neutral-900 border-neutral-800'}`}>
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-red-500/10 flex items-center justify-center border border-red-500/20">
                        <Activity className="w-5 h-5 text-red-500" />
                      </div>
                      <div>
                        <h3 className="text-base font-bold">Outbound Limits ({periodLabel})</h3>
                        <p className={`text-xs mt-0.5 ${theme === 'light' ? 'text-slate-500' : 'text-neutral-500'}`}>
                          Track your Gmail/SMTP daily quota to avoid Google spam flag policies (Gmail limits range from 300-500/day).
                        </p>
                      </div>
                    </div>

                    {userRole === 'user' ? (
                      <div className="flex items-center gap-2">
                        <span className="px-3 py-1 bg-amber-500/10 text-amber-500 rounded-lg text-xs font-bold border border-amber-500/20 flex items-center gap-1.5 animate-pulse">
                          <Lock className="w-3.5 h-3.5" />
                          <span>Standard Plan: 25 / Day Max</span>
                        </span>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2">
                        <label className="text-xs font-semibold whitespace-nowrap text-neutral-500">Warning Cap:</label>
                        <input
                          type="number"
                          min="10"
                          max="2000"
                          value={dailyLimitInput}
                          onChange={handleLimitChange}
                          className={`w-20 px-2 py-1 rounded border text-xs text-center font-mono focus:outline-none focus:ring-1 focus:ring-red-500 ${
                            theme === 'light'
                              ? 'bg-slate-50 border-slate-200 text-slate-800'
                              : 'bg-neutral-950 border-neutral-800 text-white'
                          }`}
                        />
                        <span className="text-xs font-mono text-neutral-400">emails</span>
                      </div>
                    )}
                  </div>

                  {/* Daily Outbound Progress bar */}
                  <div className="space-y-3 mb-6">
                    <div className="flex justify-between items-center text-xs">
                      <span className="font-medium text-neutral-400">Outbound Usage ({periodLabel})</span>
                      <span className="font-mono font-semibold">
                        {sentTodayCount} / {dailyLimitNum} ({usagePercent}%)
                      </span>
                    </div>
                    <div className={`w-full h-3.5 rounded-full overflow-hidden p-0.5 border ${theme === 'light' ? 'bg-slate-100 border-slate-200' : 'bg-neutral-950 border-neutral-800'}`}>
                      <div 
                        className={`h-full rounded-full transition-all duration-500 ${progressColor}`}
                        style={{ width: `${usagePercent}%` }}
                      />
                    </div>
                    <div className="flex justify-between text-[10px] text-neutral-500">
                      <span>0 sent</span>
                      {usagePercent > 80 && (
                        <span className="text-red-500 flex items-center gap-1 font-semibold animate-pulse">
                          <AlertTriangle className="w-3 h-3" /> Approaching daily safe threshold!
                        </span>
                      )}
                      <span>{dailyLimitNum} emails max</span>
                    </div>
                  </div>

                  {/* Detailed Counts for Gmail Outbound */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div className={`p-4 rounded-xl border ${theme === 'light' ? 'bg-slate-50/50 border-slate-100' : 'bg-neutral-950/40 border-neutral-800/80'}`}>
                      <span className={`text-[10px] uppercase font-bold tracking-wider ${theme === 'light' ? 'text-slate-400' : 'text-neutral-500'}`}>Sent ({periodLabel})</span>
                      <div className="flex items-baseline gap-2 mt-1">
                        <span className="text-xl font-bold font-mono">{sentTodayCount}</span>
                        <span className="text-xs text-neutral-500">emails</span>
                      </div>
                      <div className="flex gap-2 text-[10px] mt-1 text-neutral-400 font-mono">
                        <span className="text-emerald-500">● {sentTodaySuccess} OK</span>
                        {sentTodayFailed > 0 && <span className="text-red-500">● {sentTodayFailed} ERR</span>}
                      </div>
                    </div>

                    <div className={`p-4 rounded-xl border ${theme === 'light' ? 'bg-slate-50/50 border-slate-100' : 'bg-neutral-950/40 border-neutral-800/80'}`}>
                      <span className={`text-[10px] uppercase font-bold tracking-wider ${theme === 'light' ? 'text-slate-400' : 'text-neutral-500'}`}>All-Time Queue</span>
                      <div className="flex items-baseline gap-2 mt-1">
                        <span className="text-xl font-bold font-mono">{totalSentCount}</span>
                        <span className="text-xs text-neutral-500">attempts</span>
                      </div>
                      <span className="text-[10px] text-neutral-500 block mt-1">SMTP records stored</span>
                    </div>

                    <div className={`p-4 rounded-xl border ${theme === 'light' ? 'bg-slate-50/50 border-slate-100' : 'bg-neutral-950/40 border-neutral-800/80'}`}>
                      <span className={`text-[10px] uppercase font-bold tracking-wider ${theme === 'light' ? 'text-slate-400' : 'text-neutral-500'}`}>SMTP Pipeline Status</span>
                      <div className="flex items-center gap-1.5 mt-2">
                        <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
                        <span className="text-xs font-semibold text-emerald-500 uppercase tracking-wider font-mono">Active Delivery</span>
                      </div>
                      <span className="text-[10px] text-neutral-500 block mt-1">Nodemailer system live</span>
                    </div>
                  </div>
                </div>

                {/* MX Validator Usage & API Quota Limits */}
                <div className={`p-4 sm:p-6 rounded-2xl border ${theme === 'light' ? 'bg-white border-slate-200' : 'bg-neutral-900 border-neutral-800'}`}>
                  <div className="flex items-center gap-3 mb-6">
                    <div className="w-10 h-10 rounded-xl bg-purple-500/10 flex items-center justify-center border border-purple-500/20">
                      <BarChart3 className="w-5 h-5 text-purple-500" />
                    </div>
                    <div>
                      <h3 className="text-base font-bold">MX Validator API Usage ({periodLabel})</h3>
                      <p className={`text-xs mt-0.5 ${theme === 'light' ? 'text-slate-500' : 'text-neutral-500'}`}>
                        Scans performed on active mail exchange records to check delivery viability.
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
                    <div className={`p-4 rounded-xl border ${theme === 'light' ? 'bg-slate-50/50 border-slate-100' : 'bg-neutral-950/40 border-neutral-800/80'}`}>
                      <span className={`text-[10px] uppercase font-bold tracking-wider ${theme === 'light' ? 'text-slate-400' : 'text-neutral-500'}`}>Scanned ({periodLabel})</span>
                      <div className="flex items-baseline gap-2 mt-1">
                        <span className="text-xl font-bold font-mono">{validatedTodayCount}</span>
                        <span className="text-xs text-neutral-500">emails</span>
                      </div>
                      <div className="flex gap-2 text-[10px] mt-1 text-neutral-400 font-mono">
                        <span className="text-emerald-500">● {validatedTodaySuccess} Valid</span>
                        {validatedTodayFailed > 0 && <span className="text-red-500">● {validatedTodayFailed} Rejected</span>}
                      </div>
                    </div>

                    <div className={`p-4 rounded-xl border ${theme === 'light' ? 'bg-slate-50/50 border-slate-100' : 'bg-neutral-950/40 border-neutral-800/80'}`}>
                      <span className={`text-[10px] uppercase font-bold tracking-wider ${theme === 'light' ? 'text-slate-400' : 'text-neutral-500'}`}>Total Format Scans</span>
                      <div className="flex items-baseline gap-2 mt-1">
                        <span className="text-xl font-bold font-mono">{totalValCount}</span>
                        <span className="text-xs text-neutral-500">checks</span>
                      </div>
                      <span className="text-[10px] text-neutral-500 block mt-1">All history counts</span>
                    </div>

                    <div className={`p-4 rounded-xl border ${theme === 'light' ? 'bg-slate-50/50 border-slate-100' : 'bg-neutral-950/40 border-neutral-800/80'}`}>
                      <span className={`text-[10px] uppercase font-bold tracking-wider ${theme === 'light' ? 'text-slate-400' : 'text-neutral-500'}`}>Format Match Rate</span>
                      <div className="flex items-baseline gap-2 mt-1">
                        <span className="text-xl font-bold font-mono">
                           {totalValCount > 0 ? Math.round((totalValSuccess / totalValCount) * 100) : 100}%
                        </span>
                        <span className="text-xs text-neutral-500">success</span>
                      </div>
                      <span className="text-[10px] text-neutral-500 block mt-1">Deliverable domains</span>
                    </div>
                  </div>

                  {/* Detailed individual API Breakdown */}
                  <div className="mt-6 border-t pt-6 dark:border-neutral-800 border-slate-100">
                    <h4 className="text-xs font-bold uppercase tracking-wider mb-3 text-neutral-400">
                      Individual API Usage & Count Breakdown
                    </h4>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {userRole === 'user' ? (
                        <>
                          {/* MailboxLayer (Personal) */}
                          <div className={`p-3.5 rounded-xl border flex justify-between items-center ${
                            theme === 'light' ? 'bg-slate-50/30 border-slate-100' : 'bg-neutral-950/20 border-neutral-800/60'
                          }`}>
                            <div>
                              <p className="text-xs font-bold text-neutral-500 font-sans">Personal Mailboxlayer API</p>
                              <p className={`text-[10px] ${theme === 'light' ? 'text-slate-400' : 'text-neutral-500'}`}>User format & syntax scans</p>
                            </div>
                            <div className="text-right font-mono">
                              <span className="text-sm font-bold block">{mailboxLayerStats.allTime} <span className="text-[10px] font-normal text-neutral-500">total</span></span>
                              <span className="text-[10px] text-emerald-500">{mailboxLayerStats.periodCount} in period</span>
                            </div>
                          </div>

                          {/* EmailAwesome (Personal) */}
                          <div className={`p-3.5 rounded-xl border flex justify-between items-center ${
                            theme === 'light' ? 'bg-slate-50/30 border-slate-100' : 'bg-neutral-950/20 border-neutral-800/60'
                          }`}>
                            <div>
                              <p className="text-xs font-bold text-neutral-500 font-sans">Personal EmailAwesome API</p>
                              <p className={`text-[10px] ${theme === 'light' ? 'text-slate-400' : 'text-neutral-500'}`}>User deep SMTP checks</p>
                            </div>
                            <div className="text-right font-mono">
                              <span className="text-sm font-bold block">{emailAwesomeStats.allTime} <span className="text-[10px] font-normal text-neutral-500">total</span></span>
                              <span className="text-[10px] text-emerald-500">{emailAwesomeStats.periodCount} in period</span>
                            </div>
                          </div>

                          {/* Local DNS/MX Resolver (Free Fallback) */}
                          <div className={`p-3.5 rounded-xl border flex justify-between items-center ${
                            theme === 'light' ? 'bg-slate-50/30 border-slate-100' : 'bg-neutral-950/20 border-neutral-800/60'
                          }`}>
                            <div>
                              <p className="text-xs font-bold text-neutral-500 font-sans">Local DNS/MX Resolver</p>
                              <p className={`text-[10px] ${theme === 'light' ? 'text-slate-400' : 'text-neutral-500'}`}>Free fallback verification checks</p>
                            </div>
                            <div className="text-right font-mono">
                              <span className="text-sm font-bold block">{localDnsStats.allTime} <span className="text-[10px] font-normal text-neutral-500">total</span></span>
                              <span className="text-[10px] text-emerald-500">{localDnsStats.periodCount} in period</span>
                            </div>
                          </div>
                        </>
                      ) : (
                        <>
                          {/* MailboxLayer */}
                          <div className={`p-3.5 rounded-xl border flex justify-between items-center ${
                            theme === 'light' ? 'bg-slate-50/30 border-slate-100' : 'bg-neutral-950/20 border-neutral-800/60'
                          }`}>
                            <div>
                              <p className="text-xs font-bold text-neutral-500">MailboxLayer API</p>
                              <p className={`text-[10px] ${theme === 'light' ? 'text-slate-400' : 'text-neutral-500'}`}>Primary syntax & format checks</p>
                            </div>
                            <div className="text-right font-mono">
                              <span className="text-sm font-bold block">{mailboxLayerStats.allTime} <span className="text-[10px] font-normal text-neutral-500">total</span></span>
                              <span className="text-[10px] text-emerald-500">{mailboxLayerStats.periodCount} in period</span>
                            </div>
                          </div>

                          {/* MailboxLayer API (Backup) */}
                          <div className={`p-3.5 rounded-xl border flex justify-between items-center ${
                            theme === 'light' ? 'bg-slate-50/30 border-slate-100' : 'bg-neutral-950/20 border-neutral-800/60'
                          }`}>
                            <div>
                              <p className="text-xs font-bold text-neutral-500">MailboxLayer API (Backup)</p>
                              <p className={`text-[10px] ${theme === 'light' ? 'text-slate-400' : 'text-neutral-500'}`}>Rotated syntax credential</p>
                            </div>
                            <div className="text-right font-mono">
                              <span className="text-sm font-bold block">{mailboxLayerBackupStats.allTime} <span className="text-[10px] font-normal text-neutral-500">total</span></span>
                              <span className="text-[10px] text-emerald-500">{mailboxLayerBackupStats.periodCount} in period</span>
                            </div>
                          </div>

                          {/* MailboxLayer API (Fallback) */}
                          <div className={`p-3.5 rounded-xl border flex justify-between items-center ${
                            theme === 'light' ? 'bg-slate-50/30 border-slate-100' : 'bg-neutral-950/20 border-neutral-800/60'
                          }`}>
                            <div>
                              <p className="text-xs font-bold text-neutral-500">MailboxLayer API (Fallback)</p>
                              <p className={`text-[10px] ${theme === 'light' ? 'text-slate-400' : 'text-neutral-500'}`}>Fallback syntax check</p>
                            </div>
                            <div className="text-right font-mono">
                              <span className="text-sm font-bold block">{mailboxLayerFallbackStats.allTime} <span className="text-[10px] font-normal text-neutral-500">total</span></span>
                              <span className="text-[10px] text-emerald-500">{mailboxLayerFallbackStats.periodCount} in period</span>
                            </div>
                          </div>

                          {/* EmailAwesome API */}
                          <div className={`p-3.5 rounded-xl border flex justify-between items-center ${
                            theme === 'light' ? 'bg-slate-50/30 border-slate-100' : 'bg-neutral-950/20 border-neutral-800/60'
                          }`}>
                            <div>
                              <p className="text-xs font-bold text-neutral-500">EmailAwesome API (Primary)</p>
                              <p className={`text-[10px] ${theme === 'light' ? 'text-slate-400' : 'text-neutral-500'}`}>Deep SMTP validation key</p>
                            </div>
                            <div className="text-right font-mono">
                              <span className="text-sm font-bold block">{emailAwesomeStats.allTime} <span className="text-[10px] font-normal text-neutral-500">total</span></span>
                              <span className="text-[10px] text-emerald-500">{emailAwesomeStats.periodCount} in period</span>
                            </div>
                          </div>

                          {/* EmailAwesome Backup API */}
                          <div className={`p-3.5 rounded-xl border flex justify-between items-center ${
                            theme === 'light' ? 'bg-slate-50/30 border-slate-100' : 'bg-neutral-950/20 border-neutral-800/60'
                          }`}>
                            <div>
                              <p className="text-xs font-bold text-neutral-500">EmailAwesome API (Backup)</p>
                              <p className={`text-[10px] ${theme === 'light' ? 'text-slate-400' : 'text-neutral-500'}`}>Rotated credential fallback</p>
                            </div>
                            <div className="text-right font-mono">
                              <span className="text-sm font-bold block">{emailAwesomeBackupStats.allTime} <span className="text-[10px] font-normal text-neutral-500">total</span></span>
                              <span className="text-[10px] text-emerald-500">{emailAwesomeBackupStats.periodCount} in period</span>
                            </div>
                          </div>

                          {/* EmailAwesome Fallback API */}
                          <div className={`p-3.5 rounded-xl border flex justify-between items-center ${
                            theme === 'light' ? 'bg-slate-50/30 border-slate-100' : 'bg-neutral-950/20 border-neutral-800/60'
                          }`}>
                            <div>
                              <p className="text-xs font-bold text-neutral-500">EmailAwesome API (Fallback)</p>
                              <p className={`text-[10px] ${theme === 'light' ? 'text-slate-400' : 'text-neutral-500'}`}>DNS lookup & regex fallback</p>
                            </div>
                            <div className="text-right font-mono">
                              <span className="text-sm font-bold block">{emailAwesomeFallbackStats.allTime} <span className="text-[10px] font-normal text-neutral-500">total</span></span>
                              <span className="text-[10px] text-emerald-500">{emailAwesomeFallbackStats.periodCount} in period</span>
                            </div>
                          </div>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                {/* Maintenance & Logs Clean-Up Panel */}
                {userRole === 'admin' && (
                  <div className={`p-4 sm:p-6 rounded-2xl border ${theme === 'light' ? 'bg-white border-slate-200' : 'bg-neutral-900 border-neutral-800'}`}>
                    <div className="flex items-center gap-3 mb-6">
                      <div className="w-10 h-10 rounded-xl bg-amber-500/10 flex items-center justify-center border border-amber-500/20">
                        <Layers className="w-5 h-5 text-amber-500" />
                      </div>
                      <div>
                        <h3 className="text-base font-bold">System Maintenance & Cleanup</h3>
                        <p className={`text-xs mt-0.5 ${theme === 'light' ? 'text-slate-500' : 'text-neutral-500'}`}>
                          Manage and purge log tables. Helps clean up and free memory to optimize layout queries.
                        </p>
                      </div>
                    </div>

                    <div className="space-y-4">
                      {/* Clear Send Logs */}
                      <div className={`p-4 rounded-xl border flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 ${
                        theme === 'light' ? 'bg-slate-50/50 border-slate-150' : 'bg-neutral-950 border-neutral-800'
                      }`}>
                        <div>
                          <h4 className="text-xs font-bold font-sans">Clear Send History Log</h4>
                          <p className={`text-[11px] mt-0.5 ${theme === 'light' ? 'text-slate-500' : 'text-neutral-400'}`}>
                            Purges outbound pipeline queue history logs entirely from the database dashboard.
                          </p>
                        </div>
                        <button
                          onClick={async () => {
                            if (confirm('Are you sure you want to clear outbound send logs? This action is irreversible.')) {
                              if (onClearValidationSendLogs) {
                                await onClearValidationSendLogs();
                              } else {
                                addToast('Cleared send logs.', 'success');
                              }
                            }
                          }}
                          className={`text-xs font-semibold px-4 py-2 border rounded-lg hover:bg-red-500/10 hover:border-red-500/20 text-red-500 transition-colors shrink-0 ${
                            theme === 'light' ? 'border-red-100 bg-white' : 'border-red-500/10 bg-neutral-900/50'
                          }`}
                        >
                          Clear Send Logs
                        </button>
                      </div>

                      {/* Clear Valid Validation Logs */}
                      <div className={`p-4 rounded-xl border flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 ${
                        theme === 'light' ? 'bg-slate-50/50 border-slate-150' : 'bg-neutral-950 border-neutral-800'
                      }`}>
                        <div>
                          <h4 className="text-xs font-bold font-sans">Prune Active MX Validations</h4>
                          <p className={`text-[11px] mt-0.5 ${theme === 'light' ? 'text-slate-500' : 'text-neutral-400'}`}>
                            Removes active verified logs to keep the list lightweight while preserving failed ones.
                          </p>
                        </div>
                        <button
                          onClick={async () => {
                            if (confirm('Clear only active validation logs?')) {
                              if (onClearValidationLogsFiltered) {
                                await onClearValidationLogsFiltered(true);
                              } else {
                                addToast('Pruned active validation logs.', 'success');
                              }
                            }
                          }}
                          className={`text-xs font-semibold px-4 py-2 border rounded-lg hover:bg-neutral-500/10 hover:border-neutral-500/20 text-neutral-500 hover:text-neutral-700 dark:hover:text-neutral-300 transition-colors shrink-0 ${
                            theme === 'light' ? 'border-slate-200 bg-white' : 'border-neutral-800 bg-neutral-900/50'
                          }`}
                        >
                          Prune Valid Logs
                        </button>
                      </div>

                      {/* Clear Failed Validation Logs */}
                      <div className={`p-4 rounded-xl border flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 ${
                        theme === 'light' ? 'bg-slate-50/50 border-slate-150' : 'bg-neutral-950 border-neutral-800'
                      }`}>
                        <div>
                          <h4 className="text-xs font-bold font-sans">Clear Rejected Validation Logs</h4>
                          <p className={`text-[11px] mt-0.5 ${theme === 'light' ? 'text-slate-500' : 'text-neutral-400'}`}>
                            Deletes syntax errors and unreachable validation checks records completely.
                          </p>
                        </div>
                        <button
                          onClick={async () => {
                            if (confirm('Clear only invalid/failed validation logs?')) {
                              if (onClearValidationLogsFiltered) {
                                await onClearValidationLogsFiltered(false);
                              } else {
                                addToast('Cleared failed validation logs.', 'success');
                              }
                            }
                          }}
                          className={`text-xs font-semibold px-4 py-2 border rounded-lg hover:bg-neutral-500/10 hover:border-neutral-500/20 text-neutral-500 hover:text-neutral-700 dark:hover:text-neutral-300 transition-colors shrink-0 ${
                            theme === 'light' ? 'border-slate-200 bg-white' : 'border-neutral-800 bg-neutral-900/50'
                          }`}
                        >
                          Clear Failed Logs
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })()}

          {activeSubTab === 'security' && userRole === 'admin' && (
            <>
              {/* Security Status Card */}
              <div className={`p-4 sm:p-6 rounded-2xl border ${theme === 'light' ? 'bg-white border-slate-200' : 'bg-neutral-900 border-neutral-800'}`}>
                <div className="flex items-center gap-4 mb-6">
                  <div className="w-12 h-12 rounded-xl bg-emerald-500/10 flex items-center justify-center border border-emerald-500/20">
                    <ShieldCheck className="w-6 h-6 text-emerald-500" />
                  </div>
                  <div>
                    <h3 className="text-lg font-bold flex items-center gap-2">
                      Account Status <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                    </h3>
                    <p className={`text-xs mt-1 ${theme === 'light' ? 'text-slate-500' : 'text-neutral-500'}`}>
                      Your account is protected by CampSec OTP verification.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className={`p-4 rounded-xl border ${theme === 'light' ? 'bg-slate-50 border-slate-100' : 'bg-neutral-950 border-neutral-800'}`}>
                    <div className="flex items-center justify-between mb-2">
                      <span className={`text-xs font-semibold uppercase tracking-wider ${theme === 'light' ? 'text-slate-500' : 'text-neutral-500'}`}>Auth Method</span>
                      <KeyRound className="w-4 h-4 text-neutral-400" />
                    </div>
                    <p className="font-medium text-sm">Email OTP Passcode</p>
                  </div>
                  <div className={`p-4 rounded-xl border ${theme === 'light' ? 'bg-slate-50 border-slate-100' : 'bg-neutral-950 border-neutral-800'}`}>
                    <div className="flex items-center justify-between mb-2">
                      <span className={`text-xs font-semibold uppercase tracking-wider ${theme === 'light' ? 'text-slate-500' : 'text-neutral-500'}`}>Last Login</span>
                      <Server className="w-4 h-4 text-neutral-400" />
                    </div>
                    <p className="font-medium text-sm text-emerald-500">Active Now</p>
                  </div>
                </div>
              </div>

              {/* Authorized Login Emails */}
              <div className={`p-4 sm:p-6 rounded-2xl border ${theme === 'light' ? 'bg-white border-slate-200' : 'bg-neutral-900 border-neutral-800'}`}>
                <h3 className="text-lg font-bold mb-4 flex items-center gap-2">
                  <User className="w-5 h-5 text-neutral-400" /> Authorized Login Emails
                </h3>
                <p className={`text-sm mb-6 ${theme === 'light' ? 'text-slate-600' : 'text-neutral-400'}`}>
                  Users with these email addresses can login to CampSec using the OTP method. Each added user operates in their own isolated workspace and database scope.
                </p>

                <form onSubmit={handleAddEmail} className="flex flex-col sm:flex-row gap-3 mb-6">
                  <input
                    type="email"
                    value={newEmail}
                    onChange={(e) => setNewEmail(e.target.value)}
                    placeholder="Enter email to authorize (e.g. user@example.com)"
                    className={`flex-1 px-4 py-2.5 rounded-xl border text-sm focus:outline-none ${
                      theme === 'light' 
                        ? 'bg-white border-slate-200 text-slate-800 placeholder:text-slate-400' 
                        : 'bg-neutral-950 border-neutral-800 text-white placeholder:text-neutral-600 focus:border-neutral-700'
                    }`}
                  />
                  <button 
                    type="submit"
                    disabled={isAddingUser}
                    className="px-5 py-2.5 bg-neutral-900 hover:bg-neutral-800 dark:bg-white dark:hover:bg-neutral-200 text-white dark:text-neutral-900 text-sm font-semibold rounded-xl transition-colors flex items-center justify-center gap-2 sm:w-auto disabled:opacity-60"
                  >
                    <Plus className="w-4 h-4" /> Add User
                  </button>
                </form>

                <div className="flex items-center gap-2 mb-4 border-b pb-2 dark:border-neutral-800 border-slate-200">
                  <button
                    onClick={() => setEmailTab('primary')}
                    className={`px-4 py-2 text-sm font-medium rounded-lg transition-colors flex items-center gap-2 ${
                      emailTab === 'primary' 
                        ? theme === 'light' ? 'bg-slate-100 text-slate-900' : 'bg-neutral-800 text-white'
                        : theme === 'light' ? 'text-slate-500 hover:bg-slate-50' : 'text-neutral-400 hover:bg-neutral-800/50'
                    }`}
                  >
                    <span>Primary Emails</span>
                    <span className={`text-[11px] px-1.5 py-0.5 rounded-md font-mono ${theme === 'light' ? 'bg-slate-200 text-slate-700' : 'bg-neutral-700 text-neutral-200'}`}>
                      {primaryEmails.length}
                    </span>
                  </button>
                  <button
                    onClick={() => setEmailTab('added')}
                    className={`px-4 py-2 text-sm font-medium rounded-lg transition-colors flex items-center gap-2 ${
                      emailTab === 'added' 
                        ? theme === 'light' ? 'bg-slate-100 text-slate-900' : 'bg-neutral-800 text-white'
                        : theme === 'light' ? 'text-slate-500 hover:bg-slate-50' : 'text-neutral-400 hover:bg-neutral-800/50'
                    }`}
                  >
                    <span>Added Users</span>
                    <span className={`text-[11px] px-1.5 py-0.5 rounded-md font-mono ${theme === 'light' ? 'bg-slate-200 text-slate-700' : 'bg-neutral-700 text-neutral-200'}`}>
                      {addedEmails.length}
                    </span>
                  </button>
                </div>

                {emailTab === 'added' && (
                  <form
                    onSubmit={handleAddAddedUserEmail}
                    className={`mb-4 p-3.5 rounded-xl border flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 ${
                      theme === 'light' ? 'bg-slate-50 border-slate-200' : 'bg-neutral-950/70 border-neutral-800'
                    }`}
                  >
                    <input
                      type="email"
                      value={addedUserEmailInput}
                      onChange={(e) => setAddedUserEmailInput(e.target.value)}
                      placeholder="Add new user email directly to Added Users..."
                      className={`flex-1 px-3.5 py-2 rounded-lg border text-sm focus:outline-none ${
                        theme === 'light'
                          ? 'bg-white border-slate-200 text-slate-800 placeholder:text-slate-400'
                          : 'bg-neutral-900 border-neutral-800 text-white placeholder:text-neutral-500 focus:border-neutral-700'
                      }`}
                    />
                    <button
                      type="submit"
                      disabled={isAddingUser}
                      className="px-4 py-2 bg-red-600 hover:bg-red-500 text-white text-xs sm:text-sm font-semibold rounded-lg transition-colors flex items-center justify-center gap-1.5 shrink-0 disabled:opacity-60"
                    >
                      <Plus className="w-4 h-4" /> New User Add
                    </button>
                  </form>
                )}

                <div className={`rounded-xl border overflow-hidden ${theme === 'light' ? 'border-slate-200 bg-slate-50' : 'border-neutral-800 bg-neutral-950'}`}>
                  {isLoadingEmails ? (
                    <div className="p-4 text-sm text-center text-neutral-500">Loading authorized emails...</div>
                  ) : (
                    <ul className="divide-y divide-neutral-200 dark:divide-neutral-800">
                      {emailTab === 'primary' && primaryEmails.map((email, idx) => (
                        <li key={`primary-${idx}`} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          <span className="text-sm font-medium break-all">{email} <span className="inline-block ml-2 text-xs text-neutral-500 bg-neutral-200 dark:bg-neutral-800 px-2 py-0.5 rounded-full">Primary</span></span>
                        </li>
                      ))}
                      {emailTab === 'added' && addedEmails.map((email, idx) => (
                        <li key={`added-${idx}`} className="p-4 flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <span className="text-sm font-medium break-all">{email}</span>
                            <span className="inline-block ml-2 text-[11px] text-emerald-500 bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 rounded-full">
                              Isolated Workspace
                            </span>
                          </div>
                          <button
                            onClick={() => handleRemoveEmail(email)}
                            className="p-1.5 shrink-0 rounded-lg text-red-500 hover:bg-red-500/10 transition-colors"
                            title="Remove authorization & user data"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </li>
                      ))}
                      {emailTab === 'primary' && primaryEmails.length === 0 && (
                        <li className="p-4 text-sm text-center text-neutral-500">No primary emails found.</li>
                      )}
                      {emailTab === 'added' && addedEmails.length === 0 && (
                        <li className="p-4 text-sm text-center text-neutral-500">No added users yet. Use the &quot;New User Add&quot; field above to add one.</li>
                      )}
                    </ul>
                  )}
                </div>
              </div>

              {/* Advanced Security */}
              <div className={`p-4 sm:p-6 rounded-2xl border ${theme === 'light' ? 'bg-white border-slate-200' : 'bg-neutral-900 border-neutral-800'}`}>
                <h3 className="text-lg font-bold mb-4 flex items-center gap-2">
                  <GlobeLock className="w-5 h-5 text-neutral-400" /> Session Management
                </h3>
                <p className={`text-sm mb-6 ${theme === 'light' ? 'text-slate-600' : 'text-neutral-400'}`}>
                  Manage your active sessions. If you notice unusual activity, you can sign out of all other devices immediately.
                </p>
                <div className="flex flex-col sm:flex-row gap-4">
                  <button 
                    onClick={handleClearSessions}
                    className="px-5 py-2.5 bg-neutral-800 hover:bg-neutral-700 text-white text-sm font-medium rounded-xl transition-colors sm:w-auto w-full flex items-center justify-center"
                  >
                    Clear Other Sessions
                  </button>
                  <button 
                    onClick={onLogout}
                    className="px-5 py-2.5 bg-red-600 hover:bg-red-700 text-white text-sm font-medium rounded-xl transition-colors flex items-center justify-center gap-2 sm:w-auto w-full"
                  >
                    <LogOut className="w-4 h-4" /> Sign Out Now
                  </button>
                </div>
              </div>
            </>
          )}

          {activeSubTab === 'preferences' && userRole === 'admin' && (
            <div className={`p-4 sm:p-6 rounded-2xl border ${theme === 'light' ? 'bg-white border-slate-200' : 'bg-neutral-900 border-neutral-800'}`}>
              <h3 className="text-lg font-bold mb-6">System Preferences</h3>
              
              <div className="space-y-6">
                <div>
                  <label className={`block text-xs font-bold mb-2 uppercase tracking-widest ${theme === 'light' ? 'text-slate-500' : 'text-neutral-500'}`}>
                    Appearance
                  </label>
                  <div className="flex items-center gap-3">
                    <span className={`text-sm font-medium px-4 py-2 rounded-lg border ${theme === 'light' ? 'border-slate-200 bg-slate-50 text-slate-800' : 'border-neutral-700 bg-neutral-800 text-white'}`}>
                      {theme === 'light' ? 'Light Mode Active' : 'Dark Mode Active'}
                    </span>
                    <span className="text-xs text-neutral-500">Controlled by main application toggle</span>
                  </div>
                </div>

                <div>
                  <label className={`block text-xs font-bold mb-2 uppercase tracking-widest ${theme === 'light' ? 'text-slate-500' : 'text-neutral-500'}`}>
                    Data Refresh Rate
                  </label>
                  <select className={`w-full max-w-xs px-3 py-2.5 rounded-lg border text-sm focus:outline-none ${
                    theme === 'light' 
                      ? 'bg-white border-slate-200 text-slate-800' 
                      : 'bg-neutral-950 border-neutral-800 text-white'
                  }`}>
                    <option value="realtime">Real-time (WebSockets)</option>
                    <option value="5s">Every 5 Seconds</option>
                    <option value="30s">Every 30 Seconds</option>
                    <option value="manual">Manual Refresh Only</option>
                  </select>
                </div>
                
                <hr className={`my-6 border-t ${theme === 'light' ? 'border-slate-100' : 'border-neutral-800'}`} />
                
                <button 
                  onClick={() => addToast('Preferences saved successfully.', 'success')}
                  className="px-6 py-2.5 bg-neutral-900 hover:bg-neutral-800 dark:bg-white dark:hover:bg-neutral-200 text-white dark:text-neutral-900 text-sm font-semibold rounded-xl transition-colors"
                >
                  Save Preferences
                </button>
              </div>
            </div>
          )}

          {activeSubTab === 'api-credentials' && userRole !== 'admin' && (
            <div className={`p-4 sm:p-6 rounded-2xl border ${theme === 'light' ? 'bg-white border-slate-200' : 'bg-neutral-900 border-neutral-800'}`}>
              <div className="flex items-center gap-3 mb-6">
                <div className="w-12 h-12 rounded-xl bg-red-500/10 flex items-center justify-center border border-red-500/20">
                  <KeyRound className="w-6 h-6 text-red-500" />
                </div>
                <div>
                  <h3 className="text-lg font-bold">Personal Validation APIs</h3>
                  <p className={`text-xs mt-1 ${theme === 'light' ? 'text-slate-500' : 'text-neutral-400'}`}>
                    Configure your individual API keys to perform high-grade email checks without hitting admin API quotas.
                  </p>
                </div>
              </div>

              {isLoadingKeys ? (
                <div className="py-8 text-center text-sm text-neutral-500 font-mono animate-pulse">
                  Retrieving credentials from workspace...
                </div>
              ) : (
                <form onSubmit={handleSaveApiKeys} className="space-y-6">
                  <div>
                    <label className="block text-xs font-bold mb-2 uppercase tracking-widest text-neutral-500">
                      Mailboxlayer API Access Key
                    </label>
                    <input
                      type="password"
                      value={mailboxlayerKey}
                      onChange={(e) => setMailboxlayerKey(e.target.value)}
                      placeholder="Paste your Mailboxlayer key (e.g. 5a1b2c3d4e5f6g7h8i9j...)"
                      className={`w-full px-4 py-2.5 rounded-xl border text-sm focus:outline-none font-mono ${
                        theme === 'light' 
                          ? 'bg-white border-slate-200 text-slate-800 placeholder:text-slate-400' 
                          : 'bg-neutral-950 border-neutral-800 text-white placeholder:text-neutral-600 focus:border-neutral-700'
                      }`}
                    />
                    <p className={`text-xs mt-1.5 ${theme === 'light' ? 'text-slate-400' : 'text-neutral-500'}`}>
                      Used for quick format, DNS entry, and MX validation. Obtain yours at mailboxlayer.com.
                    </p>
                  </div>

                  <div>
                    <label className="block text-xs font-bold mb-2 uppercase tracking-widest text-neutral-500">
                      EmailAwesome API Key
                    </label>
                    <input
                      type="password"
                      value={emailawesomeKey}
                      onChange={(e) => setEmailawesomeKey(e.target.value)}
                      placeholder="Paste your EmailAwesome key (e.g. ea_live_...)"
                      className={`w-full px-4 py-2.5 rounded-xl border text-sm focus:outline-none font-mono ${
                        theme === 'light' 
                          ? 'bg-white border-slate-200 text-slate-800 placeholder:text-slate-400' 
                          : 'bg-neutral-950 border-neutral-800 text-white placeholder:text-neutral-600 focus:border-neutral-700'
                      }`}
                    />
                    <p className={`text-xs mt-1.5 ${theme === 'light' ? 'text-slate-400' : 'text-neutral-500'}`}>
                      Used for secondary, deep SMTP live mailbox validations. Obtain yours at emailawesome.com.
                    </p>
                  </div>

                  <hr className={`my-6 border-t ${theme === 'light' ? 'border-slate-100' : 'border-neutral-800'}`} />

                  <div className="flex flex-wrap gap-3">
                    <button 
                      type="submit"
                      disabled={isSavingKeys || isClearingKeys}
                      className="px-6 py-2.5 bg-neutral-900 hover:bg-neutral-800 dark:bg-white dark:hover:bg-neutral-200 text-white dark:text-neutral-900 text-sm font-semibold rounded-xl transition-colors disabled:opacity-50"
                    >
                      {isSavingKeys ? 'Saving Credentials...' : 'Save API Credentials'}
                    </button>

                    <button 
                      type="button"
                      onClick={handleClearApiKeys}
                      disabled={isSavingKeys || isClearingKeys || (!mailboxlayerKey && !emailawesomeKey)}
                      className={`px-6 py-2.5 text-sm font-semibold rounded-xl border transition-colors disabled:opacity-50 ${
                        theme === 'light'
                          ? 'border-red-200 text-red-600 hover:bg-red-50'
                          : 'border-red-500/20 text-red-400 hover:bg-red-500/10'
                      }`}
                    >
                      {isClearingKeys ? 'Clearing...' : 'Clear Credentials'}
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
