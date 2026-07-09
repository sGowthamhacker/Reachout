/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { 
  Settings, 
  Eye, 
  EyeOff, 
  Activity, 
  Terminal, 
  CheckCircle2, 
  AlertCircle, 
  Loader2, 
  Save, 
  User, 
  Database,
  Trash2,
  Image as ImageIcon,
  History,
  RefreshCw,
  Server,
  Key,
  Upload,
  X,
  Calendar
} from 'lucide-react';
import { SMTPSettings } from '../types';

// Compress & Downscale avatar to a compact base64 representation to keep database sync snappy
const compressAndResizeImage = (file: File): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const src = e.target?.result as string;
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const MAX_SIZE = 120; // 120px is perfect size for high-res high-perf database-stored avatars
        let width = img.width;
        let height = img.height;

        if (width > height) {
          if (width > MAX_SIZE) {
            height *= MAX_SIZE / width;
            width = MAX_SIZE;
          }
        } else {
          if (height > MAX_SIZE) {
            width *= MAX_SIZE / height;
            height = MAX_SIZE;
          }
        }

        canvas.width = width;
        canvas.height = height;

        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(src); // Fallback to raw base64 if 2d context unavailable
          return;
        }

        // Draw image downscaled onto the canvas
        ctx.drawImage(img, 0, 0, width, height);
        
        // Output as highly optimized jpeg format to save DB bytes
        resolve(canvas.toDataURL('image/jpeg', 0.85));
      };
      img.onerror = () => {
        reject(new Error('Invalid image file format'));
      };
      img.src = src;
    };
    reader.onerror = (err) => reject(err);
    reader.readAsDataURL(file);
  });
};

interface SMTPConfigProps {
  smtpSettings: SMTPSettings;
  onSaveSMTPSettings: (settings: SMTPSettings) => void;
  isConnected: boolean;
  setIsConnected: (connected: boolean) => void;
  addToast?: (message: string, type: 'success' | 'error') => void;
  fetchWithAuth?: (url: string, options?: RequestInit) => Promise<Response>;
  showConfirm: (options: {
    title: string;
    message: string;
    onConfirm: () => void;
    confirmText?: string;
    variant?: 'danger' | 'warning' | 'info';
  }) => void;
  userRole?: 'admin' | 'user';
}

interface DBProfile {
  id: string;
  gmailAddress: string;
  senderName: string;
  senderAvatar: string;
  host: string;
  port: number;
  isVerified: boolean;
  lastVerified: string;
  createdAt: string;
  appPassword?: string;
}

interface DBActivityLog {
  id: string;
  timestamp: string;
  recipient: string;
  subject: string;
  campaignName: string;
  status: string;
  error?: string;
  details?: string;
}

export default function SMTPConfig({ 
  smtpSettings, 
  onSaveSMTPSettings, 
  isConnected, 
  setIsConnected,
  addToast,
  fetchWithAuth = fetch,
  showConfirm,
  userRole = 'admin'
}: SMTPConfigProps) {
  // Field values
  const [gmailAddress, setGmailAddress] = useState(smtpSettings.gmailAddress);
  const [appPassword, setAppPassword] = useState(smtpSettings.appPassword);
  const [senderName, setSenderName] = useState(smtpSettings.senderName);
  const [senderAvatar, setSenderAvatar] = useState(smtpSettings.senderAvatar);
  const [host, setHost] = useState(smtpSettings.host || 'smtp.gmail.com');
  const [port, setPort] = useState(smtpSettings.port || 587);

  // Database fetched States (to show "what user done")
  const [dbProfiles, setDbProfiles] = useState<DBProfile[]>([]);
  const [dbLogs, setDbLogs] = useState<DBActivityLog[]>([]);
  const [isLoadingDB, setIsLoadingDB] = useState(false);

  // UI States
  const [showPassword, setShowPassword] = useState(false);
  const [isSavedBanner, setIsSavedBanner] = useState(false);
  
  // Real Handshake test states
  const [isTesting, setIsTesting] = useState(false);
  const [testOutputLogs, setTestOutputLogs] = useState<string[]>([]);
  const [testError, setTestError] = useState('');

  // Avatar uploading states
  const [isDragging, setIsDragging] = useState(false);
  const [avatarError, setAvatarError] = useState('');
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);

  const handleFileProcessing = async (file: File) => {
    if (!file.type.startsWith('image/')) {
      setAvatarError('Please select a valid image file (PNG, JPG, WEBP, etc.)');
      return;
    }
    
    // Check if the size exceeds 8MB
    if (file.size > 8 * 1024 * 1024) {
      setAvatarError('Image is too large. Max size allowed is 8MB.');
      return;
    }

    setIsUploadingAvatar(true);
    setAvatarError('');

    try {
      const base64Str = await compressAndResizeImage(file);
      setSenderAvatar(base64Str);
      if (addToast) {
        addToast('Uploaded successfully!', 'success');
      }
    } catch (err: any) {
      console.error(err);
      setAvatarError(err.message || 'Error processing image format.');
    } finally {
      setIsUploadingAvatar(false);
    }
  };

  // Fetch Database Profiles and Handshake history logs from Server-side Database
  const fetchDatabaseInfo = async () => {
    setIsLoadingDB(true);
    try {
      const res = await fetchWithAuth('/api/smtp-config');
      const data = await res.json();
      if (data.status === 'ok') {
        setDbProfiles(data.profiles || []);
        setDbLogs(data.logs || []);
      }
    } catch (err) {
      console.error('Error loading database configurations:', err);
    } finally {
      setIsLoadingDB(false);
    }
  };

  useEffect(() => {
    fetchDatabaseInfo();
  }, []);

  // Sync fields when prop `smtpSettings` asynchronously arrives from server database or changes
  useEffect(() => {
    if (smtpSettings) {
      setGmailAddress(smtpSettings.gmailAddress || '');
      setAppPassword(smtpSettings.appPassword || '');
      setSenderName(smtpSettings.senderName || '');
      setSenderAvatar(smtpSettings.senderAvatar || '');
      setHost(smtpSettings.host || 'smtp.gmail.com');
      setPort(smtpSettings.port || 587);
    }
  }, [smtpSettings]);

  // Save Settings handler - actually saves to server-side Database
  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!gmailAddress.trim() || !appPassword.trim() || !senderName.trim()) {
      if (addToast) {
        addToast('Please fill out all required fields first.', 'error');
      } else {
        alert('Please fill out required fields.');
      }
      return;
    }

    // Always preserve current profile ID so we modify the correct entry inside SMTP DB file
    const payload = {
      id: smtpSettings.id || 'primary',
      gmailAddress: gmailAddress.trim(),
      appPassword: appPassword === '••••••••••••••••' ? (smtpSettings.appPassword || '') : appPassword.trim(),
      senderName: senderName.trim(),
      senderAvatar: senderAvatar.trim(),
      host: host.trim(),
      port: Number(port),
    };

    try {
      // 1. Update global state / parent storage
      onSaveSMTPSettings(payload);

      // 2. Save directly to server-side database
      const res = await fetchWithAuth('/api/smtp-config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (data.status === 'ok') {
        setDbProfiles(data.profiles || []);
        setDbLogs(data.logs || []);
        setIsSavedBanner(true);
        setTimeout(() => setIsSavedBanner(false), 3000);
        if (addToast) {
          addToast('SMTP settings saved secure in DB!', 'success');
        }
      }
    } catch (err) {
      console.error('Failed to save to database:', err);
      if (addToast) {
        addToast('Failed saving database credentials.', 'error');
      } else {
        alert('Failed saving database credentials.');
      }
    }
  };

  // Real backend SMTP Connection verification (Nodemailer handshake verified!)
  const handleTestConnection = async () => {
    const targetUser = gmailAddress.trim();
    if (!targetUser) {
      setTestError('Provide gmail address to init diagnostics.');
      return;
    }

    // Resolve the real password, defaulting to database store if input is mask representation
    let targetPass = appPassword;
    const dbMatch = dbProfiles.find(p => p.gmailAddress.toLowerCase() === targetUser.toLowerCase());
    if (targetPass === '••••••••••••••••' || !targetPass) {
      if (dbMatch && dbMatch.appPassword) {
        targetPass = dbMatch.appPassword;
      }
    }

    if (!targetPass) {
      setTestError('Provide app password or key to verify authentication.');
      return;
    }

    setIsTesting(true);
    setTestError('');
    setIsConnected(false);
    
    const dbMailAddress = dbMatch ? dbMatch.gmailAddress : 'None';
    const isSameEmail = dbMatch && dbMatch.gmailAddress.toLowerCase() === targetUser.toLowerCase();
    const isSamePassword = dbMatch && dbMatch.appPassword === targetPass;

    const initialLogs = [
      `[INIT] Commencing real-time server connection handshake for SMTP target <${targetUser}>...`,
      `[DB_CHECK] Current input: <${targetUser}> | DB Primary config: <${dbMailAddress}>`,
      `[DB_COMPARE] Resolving active credentials from matching database keys...`
    ];

    if (dbMatch) {
      if (isSameEmail && isSamePassword) {
        initialLogs.push(`[DB_SYNC] Matches Database! Current form credentials match the stored database profile entry perfectly.`);
      } else {
        initialLogs.push(`[DB_OVERRIDE] Input credentials modified! Automatically updating and overwriting stored database entry with current inputs...`);
      }
    } else {
      initialLogs.push(`[DB_NEW] No existing entry found in SMTP tables. Creating a new database profile for <${targetUser}>.`);
    }

    setTestOutputLogs(initialLogs);
    
    // Auto sync current form inputs to server database so "db store ok"
    const syncPayload = {
      id: dbMatch ? dbMatch.id : (smtpSettings.id || 'primary'),
      gmailAddress: targetUser,
      appPassword: targetPass,
      senderName: senderName.trim() || 'Admin Name',
      senderAvatar: senderAvatar.trim() || '',
      host: host.trim(),
      port: Number(port),
    };

    try {
      const syncRes = await fetchWithAuth('/api/smtp-config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(syncPayload),
      });
      const syncData = await syncRes.json();
      if (syncData.status === 'ok') {
        setTestOutputLogs(prev => [...prev, `[DB_WRITE] Server-side Database written successfully. Storing synced profile for <${targetUser}>...`]);
        if (syncData.profiles) setDbProfiles(syncData.profiles);
        if (syncData.logs) setDbLogs(syncData.logs);
      }
    } catch (saveErr) {
      setTestOutputLogs(prev => [...prev, `[DB_WARN] Could not write automatically to server database, testing inputs directly.`]);
    }

    setTestOutputLogs(prev => [...prev, `Action: Triggering Nodemailer server-side validation...`]);
    
    try {
      const res = await fetchWithAuth('/api/verify-smtp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          smtpHost: host.trim(),
          smtpPort: Number(port),
          smtpUser: targetUser,
          smtpPass: targetPass
        })
      });

      const data = await res.json();
      if (data.logs) {
        setTestOutputLogs(prev => [...prev, ...data.logs]);
      }

      if (data.status === 'ok' && data.isConnected) {
        setIsConnected(true);
        if (addToast) addToast(`Connection to ${targetUser} established!`, 'success');
        
        // Sync app-wide state with the verified credentials so they're fully saved
        onSaveSMTPSettings(syncPayload);

        // Refresh database history & profiles
        if (data.dbProfiles) setDbProfiles(data.dbProfiles);
        if (data.dbLogs) setDbLogs(data.dbLogs);
      } else {
        setIsConnected(false);
        if (addToast) addToast(`SMTP Auth failed for ${targetUser}.`, 'error');
        setTestError(data.error || 'SMTP Authentication failed or custom connection block active.');
        if (data.dbProfiles) setDbProfiles(data.dbProfiles);
        if (data.dbLogs) setDbLogs(data.dbLogs);
      }
    } catch (err: any) {
      setTestOutputLogs(prev => [...prev, `[ERROR] Connection failure: ${err.message || 'Network Timeout'}`]);
      setTestError('Database verification failed or NodeJS port connectivity issue.');
      setIsConnected(false);
    } finally {
      setIsTesting(false);
    }
  };

  // Select a profile from the database to populate fields
  const handleLoadProfileToFields = (p: DBProfile) => {
    setGmailAddress(p.gmailAddress);
    setSenderName(p.senderName);
    setSenderAvatar(p.senderAvatar);
    setHost(p.host);
    setPort(p.port);
    setAppPassword(p.appPassword || '');
    if (addToast) addToast(`Profile ${p.gmailAddress} loaded to input fields.`, 'success');
  };

  // Delete a profile from the database
  const handleDeleteProfile = async (id: string, email: string) => {
    showConfirm({
      title: 'Remove Configuration',
      message: `Are you sure you want to remove the configured profile for ${email}? This will delete the entry from the database.`,
      confirmText: 'Remove Profile',
      onConfirm: async () => {
        try {
          const res = await fetchWithAuth(`/api/smtp-config/${id}`, {
            method: 'DELETE'
          });
          const data = await res.json();
          if (data.status === 'ok') {
            setDbProfiles(data.profiles || []);
            setDbLogs(data.logs || []);
            if (addToast) addToast('SMTP profile deleted successfully.', 'success');
          } else {
            if (addToast) addToast('Failed to delete profile.', 'error');
          }
        } catch (err) {
          console.error('Failed to delete profile:', err);
          if (addToast) addToast('Failed to delete profile.', 'error');
        }
      }
    });
  };

  // Clear all SMTP logs from database
  const [isClearingLogs, setIsClearingLogs] = useState(false);
  const [showClearConfirm, setShowClearConfirm] = useState(false);

  const handleClearAuditLogs = async () => {
    setIsClearingLogs(true);
    try {
      const res = await fetchWithAuth('/api/smtp-logs', {
        method: 'DELETE'
      });
      const data = await res.json();
      if (data.status === 'ok') {
        setDbLogs([]);
        setShowClearConfirm(false);
        if (addToast) {
          addToast('Audit trail history logs cleared successfully!', 'success');
        }
      }
    } catch (err) {
      console.error('Failed to clear audit logs:', err);
      if (addToast) {
        addToast('Could not clear verification log trail.', 'error');
      }
    } finally {
      setIsClearingLogs(false);
    }
  };

  // Clear output logs
  const handleClearTerminal = () => {
    setTestOutputLogs([]);
    setTestError('');
  };


  return (
    <div className="space-y-8" id="smtp-root-container">
      
      {/* 2-Column form and output block */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* Outbound SMTP form setup */}
        <div className="lg:col-span-2 bg-neutral-900 border border-neutral-800 p-6 md:p-8 rounded-xl space-y-6 shadow-xl relative overflow-hidden">
          <div className="absolute top-0 left-0 w-1.5 h-full bg-red-600" />
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-bold text-white flex items-center gap-2">
                <Server className="w-5 h-5 text-red-500" />
                <span>Email Server Configuration</span>
              </h2>
              <p className="text-xs text-neutral-400 mt-1">Configure database-persisted credentials to verify mailserver pathways.</p>
            </div>
            <span className="text-[10px] font-mono uppercase bg-neutral-800 text-neutral-400 px-2 py-1 rounded border border-neutral-700">
              DATABASE CONTEXT
            </span>
          </div>

          <form onSubmit={handleSaveSettings} className="space-y-6">
            
            {/* Username and Password fields */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className="block text-xs font-semibold text-neutral-400 uppercase tracking-wider mb-2" htmlFor="smtp-gmail">
                  Gmail Username / Auth Email*
                </label>
                <input
                  id="smtp-gmail"
                  type="email"
                  required
                  placeholder="marketing@yourdomain.com"
                  value={gmailAddress}
                  onChange={(e) => setGmailAddress(e.target.value)}
                  className="w-full bg-neutral-950 border border-neutral-800 focus:border-red-500 rounded-lg py-2.5 px-4 text-white placeholder-neutral-600 outline-none transition-colors text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-neutral-400 uppercase tracking-wider mb-2" htmlFor="smtp-password">
                  Gmail App Password*
                </label>
                <div className="relative">
                  <input
                    id="smtp-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    placeholder="16-character google app code"
                    value={appPassword}
                    onChange={(e) => setAppPassword(e.target.value)}
                    className="w-full bg-neutral-950 border border-neutral-800 focus:border-red-500 rounded-lg py-2.5 px-4 pr-10 text-white placeholder-neutral-600 outline-none transition-colors text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-neutral-500 hover:text-white transition-colors"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            </div>

            {/* Profile configuration */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className="block text-xs font-semibold text-neutral-400 uppercase tracking-wider mb-2" htmlFor="smtp-sender-name">
                  Sender Public Identity*
                </label>
                <div className="relative">
                  <input
                    id="smtp-sender-name"
                    type="text"
                    required
                    placeholder="John Doe"
                    value={senderName}
                    onChange={(e) => setSenderName(e.target.value)}
                    className="w-full bg-neutral-950 border border-neutral-800 focus:border-red-500 rounded-lg py-2.5 px-4 pl-10 text-white placeholder-neutral-600 outline-none transition-colors text-sm"
                  />
                  <User className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-600" />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-neutral-400 uppercase tracking-wider mb-2">
                  Sender Avatar (Base64 Database Storage)
                </label>
                <div className="flex items-center gap-4 bg-neutral-950 border border-neutral-800/80 p-3 rounded-lg min-h-[96px]">
                  {/* Current Avatar preview with instant remove tool */}
                  <div className="relative shrink-0 group">
                    <img
                      src={senderAvatar || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&q=80&w=80'}
                      alt="Sender Avatar Preview"
                      className="w-14 h-14 rounded-full object-cover border border-neutral-800 bg-neutral-900 group-hover:border-red-500/40 transition-all duration-200"
                      referrerPolicy="no-referrer"
                    />
                    {senderAvatar && (
                      <button
                        type="button"
                        id="avatar-clear-btn"
                        onClick={() => {
                          setSenderAvatar('');
                          setAvatarError('');
                        }}
                        className="absolute -top-1 -right-1 bg-red-600 hover:bg-red-700 text-white rounded-full p-1 shadow-md transition-all cursor-pointer opacity-90 hover:scale-105"
                        title="Remove avatar"
                      >
                        <X className="w-2.5 h-2.5" />
                      </button>
                    )}
                  </div>

                  {/* Drag and Drop trigger box */}
                  <div className="flex-1 min-w-0">
                    <div
                      id="avatar-dropzone"
                      onDragOver={(e) => {
                        e.preventDefault();
                        setIsDragging(true);
                      }}
                      onDragLeave={() => setIsDragging(false)}
                      onDrop={async (e) => {
                        e.preventDefault();
                        setIsDragging(false);
                        const files = e.dataTransfer.files;
                        if (files && files.length > 0) {
                          await handleFileProcessing(files[0]);
                        }
                      }}
                      onClick={() => {
                        document.getElementById('avatar-file-input')?.click();
                      }}
                      className={`border border-dashed rounded-lg p-2.5 text-center cursor-pointer transition-all duration-200 flex flex-col items-center justify-center gap-1 ${
                        isDragging
                          ? 'border-red-500 bg-red-500/5 text-red-400'
                          : 'border-neutral-800 hover:border-neutral-700 bg-neutral-900/30 text-neutral-400 hover:text-neutral-300'
                      }`}
                    >
                      <input
                        id="avatar-file-input"
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={async (e) => {
                          const files = e.target.files;
                          if (files && files.length > 0) {
                            await handleFileProcessing(files[0]);
                          }
                        }}
                      />
                      {isUploadingAvatar ? (
                        <span className="text-[10px] font-mono flex items-center gap-1 text-red-500 py-1 font-semibold uppercase tracking-wider">
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          Downscaling...
                        </span>
                      ) : (
                        <>
                          <div className="flex items-center gap-1">
                            <Upload className="w-3 h-3 text-neutral-500 shrink-0" />
                            <span className="text-xs font-semibold">Upload Image</span>
                          </div>
                          <span className="text-[9.5px] text-neutral-500 truncate max-w-full block">
                            Drop files or click to choose
                          </span>
                        </>
                      )}
                    </div>
                    {avatarError && (
                      <p className="text-[9.5px] text-red-500 font-medium mt-1">
                        {avatarError}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Outgoing Mailserver details */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
              <div>
                <label className="block text-xs font-semibold text-neutral-500 uppercase tracking-wider mb-2" htmlFor="smtp-host">
                  Outgoing Mailserver Host
                </label>
                <input
                  id="smtp-host"
                  type="text"
                  value={host}
                  onChange={(e) => setHost(e.target.value)}
                  className="w-full bg-neutral-950 border border-neutral-800 focus:border-red-500 rounded-lg py-2.5 px-4 text-neutral-400 outline-none font-mono text-xs"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-neutral-500 uppercase tracking-wider mb-2" htmlFor="smtp-port">
                  Port Number (TLS / SSL Connection)
                </label>
                <input
                  id="smtp-port"
                  type="number"
                  value={port}
                  onChange={(e) => setPort(Number(e.target.value))}
                  className="w-full bg-neutral-950 border border-neutral-800 focus:border-red-500 rounded-lg py-2.5 px-4 text-neutral-400 outline-none font-mono text-xs"
                />
              </div>
            </div>

            <div className="border-t border-neutral-800/80 pt-6 mt-6 flex items-center justify-between">
              <span className="text-[10px] text-neutral-500 font-mono flex items-center gap-1.5">
                <Database className="w-3.5 h-3.5 text-neutral-600" />
                <span>DB-Stored encryption profile actively synced</span>
              </span>
              
              <div className="flex gap-4 items-center">
                {isSavedBanner && (
                  <span id="smtp-saved-feedback" className="text-xs text-green-400 flex items-center gap-1.5 font-medium transition-all">
                    <CheckCircle2 className="w-4 h-4 animate-bounce" /> Verified and Saved to DB!
                  </span>
                )}
                
                <button
                  type="submit"
                  id="save-smtp-btn"
                  className="bg-red-600 hover:bg-red-700 text-white px-5 py-2.5 rounded-lg text-xs font-semibold uppercase tracking-wider flex items-center gap-2 transition-all active:scale-95 shadow-lg shadow-red-900/20 cursor-pointer"
                >
                  <Save className="w-4 h-4" />
                  <span>Update & Save to DB</span>
                </button>
              </div>
            </div>
          </form>
        </div>

        {/* Real Backend Handshake feedback output */}
        <div className="bg-neutral-900 border border-neutral-800 p-6 md:p-8 rounded-xl flex flex-col h-full min-h-[380px] shadow-xl relative">
          <div className="absolute top-0 right-0 w-24 h-24 bg-red-600/5 rounded-full blur-3xl pointer-events-none" />
          
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-white text-md flex items-center gap-2">
              <Terminal className="w-5 h-5 text-red-500" />
              <span>Email Server Test Output</span>
            </h3>
            {testOutputLogs.length > 0 && (
              <button
                onClick={handleClearTerminal}
                className="text-[9px] font-bold text-red-500 hover:text-white uppercase tracking-widest bg-red-500/10 hover:bg-red-600 px-2 py-0.5 rounded border border-red-500/20 transition-all flex items-center gap-1 shadow-lg shadow-red-900/10"
              >
                <Trash2 className="w-2.5 h-2.5" />
                <span>Clear Console</span>
              </button>
            )}
          </div>

          {/* Test Logs Window */}
          <div className="mt-6 flex-1 bg-black border border-neutral-800 rounded-lg p-4 font-mono text-xs leading-relaxed overflow-y-auto max-h-[300px] flex flex-col justify-between">
            <div className="space-y-1.5">
              <span className="text-neutral-500 block border-b border-neutral-800/80 pb-2 uppercase tracking-wider text-[10px] font-bold mb-2">
                active tcp/smtp log stream
              </span>
              {testOutputLogs.map((log, idx) => {
                let colorClass = 'text-neutral-400';
                if (log.includes('[INIT]')) colorClass = 'text-amber-500';
                if (log.includes('SECURE:') || log.includes('Success!') || log.includes('Socket connected')) colorClass = 'text-emerald-400';
                if (log.includes('Authentication authorized') || log.includes('fully synced')) colorClass = 'text-emerald-400 font-semibold';
                if (log.includes('FAILURE') || log.includes('ERROR') || log.includes('failed')) colorClass = 'text-red-400';
                return (
                  <span key={idx} className={`block text-[11px] ${colorClass}`}>
                    {log}
                  </span>
                )
              })}
              {testOutputLogs.length === 0 && (
                <p className="text-neutral-600 italic py-12 text-center text-xs">SMTP Handshake inactive. Press Test below to query server.</p>
              )}
            </div>
            
            {isTesting && (
              <div className="flex items-center gap-2 text-red-500 font-mono text-[10px] uppercase font-bold animate-pulse mt-4 pt-4 border-t border-neutral-900">
                <div className="w-3.5 h-3.5 rounded-full border-2 border-red-500 border-t-transparent animate-spin" />
                <span>CONNECTING ACTIVE SERVER PLUGINS...</span>
              </div>
            )}
          </div>

          {/* Test connection results banner */}
          {testError && (
            <div className="space-y-4 text-xs mt-4">
              <div id="smtp-test-error" className="p-3 bg-red-500/10 border border-red-500/20 rounded-lg flex items-center gap-3 text-red-500">
                <div className="w-6 h-6 rounded-full bg-red-500 flex items-center justify-center text-white shrink-0 shadow-lg shadow-red-500/20">
                  <X className="w-3.5 h-3.5" strokeWidth={4} />
                </div>
                <span className="font-semibold">{testError}</span>
              </div>

              {/* Dynamic Credential Diagnostic Support box */}
              {(testError.includes('535') || testError.toLowerCase().includes('accepted') || testError.toLowerCase().includes('credential')) && (
                <div className="p-4 bg-amber-500/10 border border-amber-500/20 rounded-lg space-y-2 text-amber-300">
                  <div className="flex items-center gap-2 font-bold text-amber-400">
                    <span className="bg-amber-500 text-black text-[10px] px-1.5 py-0.5 rounded font-black">DIAGNOSTIC DECODER</span>
                    <span>Gmail App Password Required</span>
                  </div>
                  <p className="leading-relaxed text-[11px] text-neutral-300">
                    The active SMTP handshake target was identified as <strong>{gmailAddress}</strong>. 
                    Google's email servers strictly reject raw Gmail passwords for SMTP pathways since May 2022. You must input a <strong>16-character Google App Password</strong> instead.
                  </p>
                  <div className="bg-black/60 border border-neutral-800/80 p-3 rounded text-[11px] font-mono text-neutral-300 space-y-1.5">
                    <span className="text-amber-400 font-bold block mb-1">Step-by-Step Generation Guide:</span>
                    <div>1. Go to your <a href="https://myaccount.google.com" target="_blank" rel="referrer noopener" className="underline text-red-400 font-bold hover:text-red-300">Google Account Dashboard</a>.</div>
                    <div>2. Navigate to the <strong>Security</strong> section and make sure <strong>2-Step Verification</strong> is turned <span className="text-emerald-500 font-bold">ON</span>.</div>
                    <div>3. Use the search bar in your Google Account settings, search for &quot;<strong>App Passwords</strong>&quot;.</div>
                    <div>4. Provide a label name (e.g., &quot;CampSec App&quot;) and click <strong>Create</strong>.</div>
                    <div>5. Copy the generated <strong>16-character code</strong> (typically formatted like <span className="bg-neutral-900 border border-neutral-700 px-1 py-0.5 text-white rounded font-bold">abcd efgh ijkl mnop</span>).</div>
                    <div>6. Strip any spaces or keep them intact, paste it directly into the <strong>Gmail App Password</strong> input above, and click <strong>Update & Save to DB</strong>, then retry testing.</div>
                  </div>
                </div>
              )}
            </div>
          )}

          {isConnected && !isTesting && (
            <div id="smtp-test-success" className="mt-4 p-4 bg-emerald-500/10 border border-emerald-500/20 rounded-xl flex flex-col gap-3">
              <div className="flex items-center gap-3">
                <div className="w-7 h-7 rounded-full bg-emerald-500 flex items-center justify-center text-white shrink-0 shadow-lg shadow-emerald-500/20 ring-4 ring-emerald-500/10">
                  <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="20 6 9 17 4 12" />
                  </svg>
                </div>
                <span className="text-[13px] font-black text-emerald-500 tracking-tight leading-tight uppercase">
                  Handshake Successful!
                </span>
              </div>
              <div className="bg-black/40 border border-neutral-800/50 rounded-lg p-3 flex flex-col gap-2 text-[11px] font-mono text-neutral-300">
                <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-1 sm:gap-2">
                  <span className="text-neutral-500">Auth Target:</span>
                  <span className="text-emerald-400 font-bold break-all text-left sm:text-right">{gmailAddress}</span>
                </div>
                <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-1 sm:gap-2">
                  <span className="text-neutral-500">Status:</span>
                  <span className="text-emerald-500 font-bold uppercase text-[9px] bg-emerald-500/15 px-2 py-0.5 rounded-full border border-emerald-500/20 w-fit">
                    Fully Synced & Active
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* Trigger test button */}
          <div className="mt-6 pt-4 border-t border-neutral-800/80">
            <button
              type="button"
              id="test-connection-btn"
              onClick={handleTestConnection}
              disabled={isTesting}
              className={`w-full py-2.5 px-4 rounded-lg text-xs font-semibold uppercase tracking-wider flex items-center justify-center gap-2 transition-all ${
                isTesting 
                  ? 'bg-neutral-800 text-neutral-500 cursor-not-allowed' 
                  : 'bg-neutral-800 hover:bg-neutral-700 text-white cursor-pointer active:scale-[0.98]'
              }`}
            >
              <Activity className={`w-4 h-4 ${isTesting ? 'animate-spin text-red-500' : 'text-red-500'}`} />
              <span>{isTesting ? 'Verifying Sockets...' : 'Test Handshake via Server'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* SECTION: DATABASE SAVED SMTP CONFIGS - Shows exactly what the user has done conceptually */}
      {userRole === 'admin' && (
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-8 pt-2">
        
        {/* Outbound Profiles Saved in Database */}
        <div className="xl:col-span-2 bg-neutral-900 border border-neutral-800 rounded-xl p-4 sm:p-6 shadow-xl w-full max-w-full overflow-hidden space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-neutral-800">
            <div className="flex items-center gap-2">
              <Database className="w-4.5 h-4.5 text-red-500" />
              <h3 className="font-bold text-white text-sm uppercase tracking-wider">Saved SMTP Profiles in Database</h3>
            </div>
            <button 
              onClick={fetchDatabaseInfo} 
              className="text-neutral-400 hover:text-white hover:bg-neutral-800 p-1.5 rounded transition-colors"
              title="Sync tables"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoadingDB ? 'animate-spin text-red-500' : ''}`} />
            </button>
          </div>

          {isLoadingDB && dbProfiles.length === 0 ? (
            <div className="text-center py-8 text-xs text-neutral-500">Querying SMTP database catalogs...</div>
          ) : dbProfiles.length === 0 ? (
            <div className="text-center py-8 text-neutral-500 text-xs italic">No database entries detected yet. Set details above and click save.</div>
          ) : (
            <div className="overflow-x-auto w-full">
              <div className="inline-block min-w-full align-middle">
                <table className="min-w-[600px] w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-neutral-800/80 text-neutral-500 uppercase tracking-widest text-[9px] font-bold">
                    <th className="py-3 px-2">Sender</th>
                    <th className="py-3 px-2">Account</th>
                    <th className="py-3 px-2">Last Handshake</th>
                    <th className="py-3 px-2">Status</th>
                    <th className="py-3 px-2 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-800/50">
                  {dbProfiles.map((p) => (
                    <tr key={p.id} className="group hover:bg-neutral-800/30 transition-colors">
                      <td className="py-3.5 px-2 max-w-[180px] sm:max-w-[250px]">
                        <div className="flex items-center gap-2.5">
                          <img 
                            src={p.senderAvatar || 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&q=80&w=80'} 
                            alt={p.senderName}
                            className="w-7 h-7 rounded-full object-cover border border-neutral-800 shrink-0"
                            referrerPolicy="no-referrer"
                          />
                          <div className="min-w-0 flex-1">
                            <p className="font-semibold text-neutral-200 truncate">{p.senderName}</p>
                            <p className="text-[10px] text-neutral-500 font-mono mt-0.5 truncate">{p.gmailAddress}</p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-2 font-mono text-[10px] text-neutral-400 max-w-[120px] truncate">
                        {p.host}:{p.port}
                      </td>
                      <td className="py-3.5 px-2 text-neutral-400 text-[10px] font-mono whitespace-nowrap">
                        <div className="flex items-center gap-1.5 group-hover:text-red-500/80 transition-colors">
                           <Calendar className="w-3 h-3 text-neutral-600" />
                           {p.lastVerified ? new Date(p.lastVerified).toLocaleString([], { dateStyle: 'short', timeStyle: 'short', hour12: true }) : 'Never'}
                        </div>
                      </td>
                      <td className="py-3.5 px-2">
                        {p.isVerified ? (
                          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-500 text-[9px] font-black tracking-widest uppercase ring-4 ring-emerald-500/5">
                            <div className="w-3.5 h-3.5 rounded-full bg-emerald-500 flex items-center justify-center text-white shrink-0 shadow-lg shadow-emerald-500/20">
                                <svg className="w-2.5 h-2.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round">
                                    <polyline points="20 6 9 17 4 12" />
                                </svg>
                            </div>
                            Verified
                          </div>
                        ) : p.lastVerified ? (
                           <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-red-500/10 border border-red-500/20 text-red-500 text-[9px] font-black tracking-widest uppercase ring-4 ring-red-500/5">
                            <div className="w-3.5 h-3.5 rounded-full bg-red-500 flex items-center justify-center text-white shrink-0 shadow-lg shadow-red-500/20">
                                <svg className="w-2.5 h-2.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round">
                                    <path d="M18 6L6 18M6 6l12 12" />
                                </svg>
                            </div>
                            Rejected
                          </div>
                        ) : (
                          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-500/10 border border-amber-500/20 text-amber-500 text-[9px] font-black tracking-widest uppercase ring-4 ring-amber-500/5">
                            <div className="w-3.5 h-3.5 rounded-full bg-amber-500 flex items-center justify-center text-white shrink-0 shadow-lg shadow-amber-500/20">
                                <Activity className="w-2.5 h-2.5" strokeWidth={3} />
                            </div>
                            Pending
                          </div>
                        )}
                      </td>
                      <td className="py-3.5 px-2 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            onClick={() => handleLoadProfileToFields(p)}
                            className="text-neutral-400 hover:text-white bg-neutral-800 hover:bg-neutral-700 px-2 py-1 rounded text-[10px] font-medium transition-all"
                          >
                            Load
                          </button>
                          {p.id !== 'primary' && (
                            <button
                              onClick={() => handleDeleteProfile(p.id, p.gmailAddress)}
                              className="text-red-500/70 hover:text-red-400 p-1 hover:bg-red-500/10 rounded transition-colors"
                              title="Delete profile from database"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              </div>
            </div>
          )}
        </div>

        {/* Database Diagnostic logs - Shows full audit trail of what user/db did */}
        <div className="bg-neutral-900 border border-neutral-800 rounded-xl p-6 shadow-xl space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-neutral-800 gap-2">
            <div className="flex items-center gap-2">
              <History className="w-4.5 h-4.5 text-red-500" />
              <h3 className="font-bold text-white text-sm uppercase tracking-wider">DB Verification History</h3>
            </div>
            <div className="flex items-center gap-2">
              {dbLogs.length > 0 && (
                <div className="flex items-center gap-2">
                  {showClearConfirm ? (
                    <div className="flex items-center gap-1.5 animate-in fade-in slide-in-from-right-2 duration-300">
                       <button
                        type="button"
                        onClick={() => setShowClearConfirm(false)}
                        className="text-[9px] font-bold text-neutral-500 hover:text-white uppercase tracking-widest px-2 py-1 rounded"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={handleClearAuditLogs}
                        disabled={isClearingLogs}
                        className="text-[9px] font-mono bg-red-600 hover:bg-red-700 text-white px-2.5 py-1 rounded transition-all active:scale-95 flex items-center gap-1 cursor-pointer shadow-lg shadow-red-900/40"
                      >
                        {isClearingLogs ? <Loader2 className="w-2.5 h-2.5 animate-spin" /> : <Trash2 className="w-2.5 h-2.5" />}
                        <span>CONFIRM WIPE</span>
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setShowClearConfirm(true)}
                      className="text-[9px] font-mono bg-red-600/10 hover:bg-red-600 border border-red-500/20 text-red-500 hover:text-white px-2.5 py-1 rounded transition-all active:scale-95 flex items-center gap-1 cursor-pointer shadow-lg shadow-red-900/10"
                      title="Clear diagnostic audit history from DB"
                    >
                      <Trash2 className="w-2.5 h-2.5" />
                      <span>WIPE ALL HISTORY</span>
                    </button>
                  )}
                </div>
              )}
              <span className="text-[10px] font-mono bg-red-600/10 text-red-500 px-2 py-0.5 rounded font-bold">
                AUDIT LOGS
              </span>
            </div>
          </div>

          <div className="space-y-3 max-h-[290px] overflow-y-auto pr-1">
            {dbLogs.filter(l => 
              l.recipient === 'System' || 
              l.subject === 'Profile Update' || 
              l.subject === 'Handshake Verification' ||
              l.campaignName === 'SMTP Test'
            ).length === 0 ? (
              <div className="text-center py-10 text-xs text-neutral-600 italic">No database status handshakes logged yet.</div>
            ) : (
              dbLogs
                .filter(l => 
                  l.recipient === 'System' || 
                  l.subject === 'Profile Update' || 
                  l.subject === 'Handshake Verification' ||
                  l.campaignName === 'SMTP Test'
                )
                .map((log) => (
                <div key={log.id} className="p-3 bg-black/40 border border-neutral-800 rounded-lg flex flex-col gap-2 hover:border-neutral-700 transition-colors group">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] text-neutral-500 font-mono flex items-center gap-1">
                      <History className="w-3 h-3" />
                      {new Date(log.timestamp).toLocaleTimeString([], { hour12: true })}
                    </span>
                    <div className={`flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[9px] font-black uppercase tracking-tighter ${
                      log.status.toLowerCase() === 'success' 
                        ? 'bg-emerald-500/10 text-emerald-500' 
                        : 'bg-red-500/10 text-red-500'
                    }`}>
                        <div className={`w-2.5 h-2.5 rounded-full flex items-center justify-center text-white shrink-0 ${
                             log.status.toLowerCase() === 'success' ? 'bg-emerald-500' : 'bg-red-500'
                        }`}>
                            {log.status.toLowerCase() === 'success' ? (
                                <svg className="w-2.5 h-2.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round">
                                    <polyline points="20 6 9 17 4 12" />
                                </svg>
                            ) : <X className="w-2.5 h-2.5" strokeWidth={5} />}
                        </div>
                        {log.status}
                    </div>
                  </div>
                  <div>
                    <h5 className="text-[11px] font-bold text-white flex justify-between items-center gap-2">
                      <span className="truncate">{log.subject || 'Handshake'}</span>
                      <span className="text-[9px] text-neutral-500 font-mono group-hover:text-red-500/70 transition-colors shrink-0">{log.recipient || 'N/A'}</span>
                    </h5>
                    <p className="text-[10px] text-neutral-400 mt-1.5 leading-relaxed italic">
                      {log.error || log.details || (log.subject ? `Action "${log.subject}" completed via server.` : 'Connection validated via server.')}
                    </p>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

      </div>
      )}

    </div>
  );
}
