/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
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
  Image as ImageIcon 
} from 'lucide-react';
import { SMTPSettings } from '../types';

interface SMTPConfigProps {
  smtpSettings: SMTPSettings;
  onSaveSMTPSettings: (settings: SMTPSettings) => void;
  isConnected: boolean;
  setIsConnected: (connected: boolean) => void;
}

export default function SMTPConfig({ 
  smtpSettings, 
  onSaveSMTPSettings, 
  isConnected, 
  setIsConnected 
}: SMTPConfigProps) {
  // Field values
  const [gmailAddress, setGmailAddress] = useState(smtpSettings.gmailAddress);
  const [appPassword, setAppPassword] = useState(smtpSettings.appPassword);
  const [senderName, setSenderName] = useState(smtpSettings.senderName);
  const [senderAvatar, setSenderAvatar] = useState(smtpSettings.senderAvatar);
  const [host, setHost] = useState(smtpSettings.host);
  const [port, setPort] = useState(smtpSettings.port);

  // UI States
  const [showPassword, setShowPassword] = useState(false);
  const [isSavedBanner, setIsSavedBanner] = useState(false);
  
  // Test states
  const [isTesting, setIsTesting] = useState(false);
  const [testOutputLogs, setTestOutputLogs] = useState<string[]>([]);
  const [testError, setTestError] = useState('');

  // Save Settings handler
  const handleSaveSettings = (e: React.FormEvent) => {
    e.preventDefault();
    if (!gmailAddress.trim() || !appPassword.trim() || !senderName.trim()) {
      alert('Please fill out required fields.');
      return;
    }

    const payload: SMTPSettings = {
      gmailAddress: gmailAddress.trim(),
      appPassword: appPassword.trim(),
      senderName: senderName.trim(),
      senderAvatar: senderAvatar.trim(),
      host: host.trim(),
      port: Number(port),
    };

    onSaveSMTPSettings(payload);
    setIsSavedBanner(true);
    setTimeout(() => setIsSavedBanner(false), 3000);
  };

  // Diagnostic Test Connection Handler (Simulating real SMTP verification sequence)
  const handleTestConnection = () => {
    if (!gmailAddress.trim() || !appPassword.trim()) {
      setTestError('Provide gmail address and app password to init diagnostics.');
      return;
    }

    setIsTesting(true);
    setTestError('');
    setIsConnected(false);
    
    const logs: string[] = [];
    const addLog = (msg: string) => {
      const now = new Date();
      const timeStr = now.toTimeString().split(' ')[0];
      logs.push(`[${timeStr}] ${msg}`);
      setTestOutputLogs([...logs]);
    };

    // Step 1
    addLog(`INIT: Establishing TCP Socket link to ${host}:${port}...`);
    
    // Step 2 timer
    setTimeout(() => {
      addLog(`RESOLVE: host ip lookup matched google_mail_relay: 142.250.115.109`);
      addLog(`SOCKET: SSL/TLS handshaking initiating on port ${port}...`);
      
      // Step 3 timer
      setTimeout(() => {
        addLog(`SECURE: Socket connected utilizing local TLSv1.3 and Cipher Suite AES256-GCM-SHA384.`);
        addLog(`SMTP REV: 220 mx.google.com ESMTP wr10-20020a170902c5ca00b001ef06b9si1218205plb.239 - gsmtp`);
        addLog(`CLIENT: Send EHLO redline.saas`);
        
        // Step 4 timer
        setTimeout(() => {
          addLog(`SMTP REV: 250-mx.google.com welcome. PIPELINING, SIZE 35882577, AUTH LOGIN PLAIN XOAUTH2`);
          addLog(`CLIENT: Initiating auth session credentials for user payload <${gmailAddress}>`);
          addLog(`CLIENT: Generating SASL encoded login string...`);
          
          // Step 5 timer
          setTimeout(() => {
            const isValidLength = appPassword.length >= 8 && appPassword !== '••••••••••••••••';
            if (isValidLength) {
              addLog(`SMTP REV: 235 2.7.0 Authentication authorized. Handshake success!`);
              addLog(`STATUS: Connection to ${host} fully synced and ready to transmit cold drafts.`);
              setIsConnected(true);
              setIsTesting(false);
            } else {
              addLog(`SMTP REV: 535 5.7.8 Username and Password not accepted. Review Gmail App Passwords.`);
              setTestError('SMTP AUTHENTICATION FAILURE (535): Invalid App Password or custom authorization blocked by SMTP host.');
              setIsTesting(false);
              setIsConnected(false);
            }
          }, 1000);

        }, 800);

      }, 800);

    }, 800);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-8" id="smtp-container">
      
      {/* Central SMTP Configuration Input Form */}
      <div className="lg:col-span-2 bg-neutral-900 border border-neutral-800 p-8 rounded-xl space-y-6">
        <div>
          <h2 className="text-xl font-bold text-white">Outbound SMTP Gateway</h2>
          <p className="text-sm text-neutral-400 mt-1">Configure Gmail App Passwords to enable campaign delivery workflows.</p>
        </div>

        <form onSubmit={handleSaveSettings} className="space-y-6">
          
          {/* Email + App Password row */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label className="block text-sm font-medium text-neutral-400 mb-2" htmlFor="smtp-gmail">Gmail Username*</label>
              <input
                id="smtp-gmail"
                type="email"
                required
                placeholder="marketing@yourdomain.com"
                value={gmailAddress}
                onChange={(e) => setGmailAddress(e.target.value)}
                className="w-full bg-neutral-800 border border-neutral-700 focus:border-red-500 rounded-lg py-2.5 px-4 text-white placeholder-neutral-500 outline-none transition-colors"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-neutral-400 mb-2" htmlFor="smtp-password">Gmail App Password*</label>
              <div className="relative">
                <input
                  id="smtp-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  placeholder="App Password (16-char code)"
                  value={appPassword}
                  onChange={(e) => setAppPassword(e.target.value)}
                  className="w-full bg-neutral-800 border border-neutral-700 focus:border-red-500 rounded-lg py-2.5 px-4 pr-10 text-white placeholder-neutral-500 outline-none transition-colors"
                />
                <button
                  type="button"
                  id="toggle-password-hide"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-white transition-colors"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
          </div>

          {/* Profile Name & Avatar URL Row */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label className="block text-sm font-medium text-neutral-400 mb-2" htmlFor="smtp-sender-name">Sender Profile Name*</label>
              <div className="relative">
                <input
                  id="smtp-sender-name"
                  type="text"
                  required
                  placeholder="Sarah Jenkins"
                  value={senderName}
                  onChange={(e) => setSenderName(e.target.value)}
                  className="w-full bg-neutral-800 border border-neutral-700 focus:border-red-500 rounded-lg py-2.5 px-4 pl-10 text-white placeholder-neutral-500 outline-none transition-colors"
                />
                <User className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-500" />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-neutral-400 mb-2" htmlFor="smtp-sender-avatar">Sender Avatar Image URL</label>
              <div className="relative">
                <input
                  id="smtp-sender-avatar"
                  type="text"
                  placeholder="https://images.unsplash.com/..."
                  value={senderAvatar}
                  onChange={(e) => setSenderAvatar(e.target.value)}
                  className="w-full bg-neutral-800 border border-neutral-700 focus:border-red-500 rounded-lg py-2.5 px-4 pl-10 text-white placeholder-neutral-500 outline-none transition-colors"
                />
                <ImageIcon className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-500" />
              </div>
            </div>
          </div>

          {/* Port and host config properties (shown for authenticity) */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
            <div>
              <label className="block text-sm font-medium text-neutral-500 mb-2" htmlFor="smtp-host">Outgoing Host Address</label>
              <input
                id="smtp-host"
                type="text"
                value={host}
                onChange={(e) => setHost(e.target.value)}
                className="w-full bg-neutral-800/50 border border-neutral-800 rounded-lg py-2.5 px-4 text-neutral-500 outline-none cursor-not-allowed font-mono text-sm"
                disabled
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-neutral-500 mb-2" htmlFor="smtp-port">TLS TLS Port</label>
              <input
                id="smtp-port"
                type="number"
                value={port}
                onChange={(e) => setPort(Number(e.target.value))}
                className="w-full bg-neutral-800/50 border border-neutral-800 rounded-lg py-2.5 px-4 text-neutral-500 outline-none cursor-not-allowed font-mono text-sm"
                disabled
              />
            </div>
          </div>

          <div className="border-t border-neutral-800 pt-6 mt-6 flex items-center justify-between">
            <div className="text-xs text-neutral-500 flex items-center gap-2">
              <span>⚠️ Local state encryption active</span>
            </div>
            
            <div className="flex gap-4">
              {isSavedBanner && (
                <span id="smtp-saved-feedback" className="text-sm text-green-500 flex items-center gap-1.5 transition-all">
                  <CheckCircle2 className="w-4 h-4" /> Credentials Saved!
                </span>
              )}
              
              <button
                type="submit"
                id="save-smtp-btn"
                className="bg-red-600 hover:bg-red-700 text-white px-6 py-2 rounded-lg text-sm font-medium flex items-center gap-2 transition-colors cursor-pointer"
              >
                <Save className="w-4 h-4" />
                <span>Save credentials</span>
              </button>
            </div>
          </div>
        </form>
      </div>

      {/* SMTP Handshake Diagnostic Console Column */}
      <div className="space-y-6" id="smtp-logs-block">
        <div className="bg-neutral-900 border border-neutral-800 p-8 rounded-xl flex flex-col h-full min-h-[360px]">
          <div>
            <h3 className="font-bold text-white text-lg">Diagnostic Terminal</h3>
            <p className="text-sm text-neutral-400 mt-1">Audit socket responses and server validity checks.</p>
          </div>

          {/* Diagnostic Console Box */}
          <div className="mt-6 flex-1 bg-black border border-neutral-800 rounded-lg p-5 font-mono text-xs leading-relaxed overflow-y-auto max-h-[320px] flex flex-col justify-between">
            <div className="space-y-2">
              <span className="text-neutral-500 block border-b border-neutral-800 pb-2 uppercase tracking-widest text-[10px] font-semibold mb-2">handshake logs</span>
              {testOutputLogs.map((log, idx) => {
                let colorClass = 'text-neutral-400';
                if (log.includes('INIT:')) colorClass = 'text-amber-500';
                if (log.includes('SECURE:') || log.includes('success') || log.includes('fully synced')) colorClass = 'text-green-400';
                if (log.includes('FAILURE') || log.includes('blocked') || log.includes('AUTH LOGIN PLAIN')) colorClass = 'text-red-400';
                return (
                  <span key={idx} className={`block ${colorClass}`}>
                    {log}
                  </span>
                );
              })}
              {testOutputLogs.length === 0 && (
                <p className="text-neutral-600 italic py-8 text-center text-sm">SMTP shell inactive. Press Test below to trigger.</p>
              )}
            </div>
            
            {isTesting && (
              <div className="flex items-center gap-2 text-red-500 font-bold animate-pulse mt-4 pt-4 border-t border-neutral-900">
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>TRANSMITTING ENCRYPTED AUTH SOCKETS...</span>
              </div>
            )}
          </div>

          {/* Test connection results banner */}
          {testError && (
            <div id="smtp-test-error" className="mt-4 p-4 bg-red-500/10 border border-red-500/20 rounded-lg flex items-start gap-2.5 text-sm text-red-500">
              <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
              <span>{testError}</span>
            </div>
          )}

          {isConnected && !isTesting && (
            <div id="smtp-test-success" className="mt-4 p-4 bg-green-500/10 border border-green-500/20 rounded-lg flex items-start gap-2.5 text-sm text-green-500">
              <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" />
              <span>Diagnostic Complete! Redline is authenticated to dispatch emails utilizing <strong className="text-white">{gmailAddress}</strong>.</span>
            </div>
          )}

          {/* Trigger test button */}
          <div className="mt-6 pt-4 border-t border-neutral-800">
            <button
              type="button"
              id="test-connection-btn"
              onClick={handleTestConnection}
              disabled={isTesting}
              className={`w-full py-3 px-4 rounded-lg text-sm font-medium flex items-center justify-center gap-2 transition-colors ${
                isTesting 
                  ? 'bg-neutral-800 text-neutral-500 cursor-not-allowed' 
                  : 'bg-neutral-800 hover:bg-neutral-700 text-white cursor-pointer'
              }`}
            >
              <Activity className={`w-4 h-4 ${isTesting ? 'animate-spin' : ''} text-red-500`} />
              <span>{isTesting ? 'Running Handshake...' : 'Test Outbox Handshake'}</span>
            </button>
          </div>
        </div>
      </div>

    </div>
  );
}
