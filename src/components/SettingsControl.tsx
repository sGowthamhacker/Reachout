import React, { useState, useEffect } from 'react';
import { ShieldCheck, KeyRound, Lock, User, LogOut, CheckCircle2, Server, GlobeLock, Plus, Trash2 } from 'lucide-react';

interface SettingsControlProps {
  theme: 'light' | 'dark';
  onLogout: () => void;
  addToast: (message: string, type: 'success' | 'error' | 'info') => void;
  fetchWithAuth: (url: string, options?: RequestInit) => Promise<Response>;
  userRole?: 'admin' | 'user';
}

export default function SettingsControl({ theme, onLogout, addToast, fetchWithAuth, userRole = 'admin' }: SettingsControlProps) {
  const [activeSubTab, setActiveSubTab] = useState<'security' | 'preferences' | 'api-credentials'>(
    userRole === 'admin' ? 'security' : 'api-credentials'
  );
  const [primaryEmails, setPrimaryEmails] = useState<string[]>([]);
  const [addedEmails, setAddedEmails] = useState<string[]>([]);
  const [newEmail, setNewEmail] = useState('');
  const [isLoadingEmails, setIsLoadingEmails] = useState(false);
  const [emailTab, setEmailTab] = useState<'primary' | 'added'>('primary');

  // User-specific API key state
  const [mailboxlayerKey, setMailboxlayerKey] = useState('');
  const [emailawesomeKey, setEmailawesomeKey] = useState('');
  const [isLoadingKeys, setIsLoadingKeys] = useState(false);
  const [isSavingKeys, setIsSavingKeys] = useState(false);
  const [isClearingKeys, setIsClearingKeys] = useState(false);

  useEffect(() => {
    fetchAllowedEmails();
    fetchUserApiKeys();
  }, []);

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

  const handleAddEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newEmail.trim() || !newEmail.includes('@')) {
      addToast('Please enter a valid email address.', 'error');
      return;
    }
    
    try {
      const res = await fetchWithAuth('/api/allowed-emails', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: newEmail.trim() })
      });
      
      const data = await res.json();
      if (res.ok) {
        if (data.primaryEmails) setPrimaryEmails(data.primaryEmails);
        if (data.addedEmails) setAddedEmails(data.addedEmails);
        setNewEmail('');
        addToast('Email added to allowed list.', 'success');
      } else {
        addToast(data.error || 'Failed to add email.', 'error');
      }
    } catch (err) {
      addToast('An error occurred.', 'error');
    }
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
          {userRole === 'admin' ? 'Settings & Login Control' : 'API Credentials'}
        </h1>
        <p className={`text-sm ${theme === 'light' ? 'text-slate-500' : 'text-neutral-400'}`}>
          {userRole === 'admin' 
            ? 'Manage your account security, sessions, and system preferences.' 
            : 'Configure your individual API keys to validate emails using your own subscription plans.'}
        </p>
      </div>

      <div className="flex flex-col md:flex-row gap-8">
        {/* Sidebar Nav */}
        {userRole === 'admin' && (
          <div className="w-full md:w-64 shrink-0 space-y-2">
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
          </div>
        )}

        {/* Main Content Area */}
        <div className="flex-1 space-y-6 min-w-0">
          {activeSubTab === 'security' && (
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
                  Users with these email addresses can login to CampSec using the OTP method.
                </p>
                
                <form onSubmit={handleAddEmail} className="flex flex-col sm:flex-row gap-3 mb-6">
                  <input
                    type="email"
                    value={newEmail}
                    onChange={(e) => setNewEmail(e.target.value)}
                    placeholder="Enter email to authorize (e.g. admin@example.com)"
                    className={`flex-1 px-4 py-2.5 rounded-xl border text-sm focus:outline-none ${
                      theme === 'light' 
                        ? 'bg-white border-slate-200 text-slate-800 placeholder:text-slate-400' 
                        : 'bg-neutral-950 border-neutral-800 text-white placeholder:text-neutral-600 focus:border-neutral-700'
                    }`}
                  />
                  <button 
                    type="submit"
                    className="px-5 py-2.5 bg-neutral-900 hover:bg-neutral-800 dark:bg-white dark:hover:bg-neutral-200 text-white dark:text-neutral-900 text-sm font-semibold rounded-xl transition-colors flex items-center justify-center gap-2 sm:w-auto"
                  >
                    <Plus className="w-4 h-4" /> Add User
                  </button>
                </form>

                <div className="flex items-center gap-2 mb-4 border-b pb-2 dark:border-neutral-800 border-slate-200">
                  <button
                    onClick={() => setEmailTab('primary')}
                    className={`px-4 py-2 text-sm font-medium rounded-lg transition-colors ${
                      emailTab === 'primary' 
                        ? theme === 'light' ? 'bg-slate-100 text-slate-900' : 'bg-neutral-800 text-white'
                        : theme === 'light' ? 'text-slate-500 hover:bg-slate-50' : 'text-neutral-400 hover:bg-neutral-800/50'
                    }`}
                  >
                    Primary Emails
                  </button>
                  <button
                    onClick={() => setEmailTab('added')}
                    className={`px-4 py-2 text-sm font-medium rounded-lg transition-colors ${
                      emailTab === 'added' 
                        ? theme === 'light' ? 'bg-slate-100 text-slate-900' : 'bg-neutral-800 text-white'
                        : theme === 'light' ? 'text-slate-500 hover:bg-slate-50' : 'text-neutral-400 hover:bg-neutral-800/50'
                    }`}
                  >
                    Added Users
                  </button>
                </div>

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
                          <span className="text-sm font-medium break-all">{email}</span>
                          <button
                            onClick={() => handleRemoveEmail(email)}
                            className="p-1.5 shrink-0 rounded-lg text-red-500 hover:bg-red-500/10 transition-colors"
                            title="Remove authorization"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </li>
                      ))}
                      {emailTab === 'primary' && primaryEmails.length === 0 && (
                        <li className="p-4 text-sm text-center text-neutral-500">No primary emails found.</li>
                      )}
                      {emailTab === 'added' && addedEmails.length === 0 && (
                        <li className="p-4 text-sm text-center text-neutral-500">No added emails found.</li>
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

          {activeSubTab === 'preferences' && (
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

          {activeSubTab === 'api-credentials' && (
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
