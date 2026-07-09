/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { 
  BookOpen, 
  KeyRound, 
  Mail, 
  ShieldCheck, 
  Send, 
  Sparkles,
  HelpCircle,
  FileText,
  Lock,
  ArrowRight
} from 'lucide-react';

interface SetupGuideProps {
  theme: 'dark' | 'light';
  userRole?: 'admin' | 'user';
  onGoToSmtp?: () => void;
  onGoToKeys?: () => void;
}

export default function SetupGuide({ theme, userRole = 'admin', onGoToSmtp, onGoToKeys }: SetupGuideProps) {
  const steps = [
    {
      title: '1. Set Up SMTP Outbound Server',
      desc: 'To send emails, you must configure your outgoing SMTP settings. Click your profile avatar in the header to access the configuration modal.',
      icon: Mail,
      color: 'text-amber-500',
      bgColor: 'bg-amber-500/10',
      borderColor: 'border-amber-500/20',
      actionText: 'Configure SMTP Now',
      action: onGoToSmtp
    },
    {
      title: '2. Add Personal API Keys',
      desc: userRole === 'admin' 
        ? 'Admin credentials can be managed globally. Added users should paste their individual Mailboxlayer and EmailAwesome API keys inside the profile Settings menu.'
        : 'Paste your individual Mailboxlayer and EmailAwesome API keys under the Profile Settings menu so that validation logs and campaigns leverage your personal quota limits.',
      icon: KeyRound,
      color: 'text-red-500',
      bgColor: 'bg-red-500/10',
      borderColor: 'border-red-500/20',
      actionText: 'Manage API Credentials',
      action: onGoToKeys
    },
    {
      title: '3. Verify MX Records',
      desc: 'Before dispatching a massive outreach list, navigate to the MX Validator tab to run on-the-fly validation on syntax, SMTP servers, and status tags.',
      icon: ShieldCheck,
      color: 'text-indigo-500',
      bgColor: 'bg-indigo-500/10',
      borderColor: 'border-indigo-500/20'
    },
    {
      title: '4. Schedule and Dispatch Campaigns',
      desc: 'Design beautiful markdown templates, write highly customizable outreach scripts using personalized merge tags, and track live status streams.',
      icon: Send,
      color: 'text-emerald-500',
      bgColor: 'bg-emerald-500/10',
      borderColor: 'border-emerald-500/20'
    }
  ];

  return (
    <div className={`space-y-8 w-full ${theme === 'light' ? 'text-slate-800' : 'text-neutral-200'}`}>
      {/* Hero Header */}
      <div className="text-center md:text-left md:flex md:items-center md:justify-between border-b pb-8 border-neutral-800/20">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 px-3 py-1 bg-red-500/10 text-red-500 text-xs font-semibold rounded-full border border-red-500/20 font-mono">
            <Sparkles className="w-3 h-3" />
            ONBOARDING COMPANION
          </div>
          <h1 className="text-3xl font-extrabold tracking-tight">Outreach &amp; Validation Guide</h1>
          <p className={`text-sm max-w-xl ${theme === 'light' ? 'text-slate-500' : 'text-neutral-400'}`}>
            Welcome to your validation suite. Read below to configure your custom API integrations and unlock full capabilities.
          </p>
        </div>
        <div className="hidden md:block">
          <BookOpen className="w-24 h-24 text-neutral-500/20" />
        </div>
      </div>

      {/* Structured steps */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {steps.map((step, idx) => {
          const Icon = step.icon;
          return (
            <div 
              key={idx} 
              className={`p-6 rounded-2xl border flex flex-col justify-between transition-all ${
                theme === 'light' 
                  ? 'bg-white border-slate-200 shadow-sm hover:shadow-md' 
                  : 'bg-neutral-900 border-neutral-800 hover:border-neutral-700'
              }`}
            >
              <div className="space-y-4">
                <div className={`w-12 h-12 rounded-xl flex items-center justify-center border ${step.bgColor} ${step.borderColor}`}>
                  <Icon className={`w-6 h-6 ${step.color}`} />
                </div>
                <div>
                  <h3 className="text-base font-bold">{step.title}</h3>
                  <p className={`text-xs mt-1.5 leading-relaxed ${theme === 'light' ? 'text-slate-500' : 'text-neutral-400'}`}>
                    {step.desc}
                  </p>
                </div>
              </div>

              {step.action && (
                <div className="mt-6 pt-4 border-t border-neutral-800/10 dark:border-neutral-800/40">
                  <button
                    onClick={step.action}
                    className={`text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${
                      theme === 'light' ? 'text-red-600 hover:text-red-700' : 'text-red-400 hover:text-red-300'
                    }`}
                  >
                    {step.actionText}
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* DETAILED STEP BY STEP CONFIGURATION GUIDE */}
      <div className={`p-6 sm:p-8 rounded-2xl border ${theme === 'light' ? 'bg-white border-slate-200 shadow-sm' : 'bg-neutral-900 border-neutral-800'}`}>
        <h2 className="text-lg font-bold mb-6 flex items-center gap-2.5">
          <FileText className="w-5 h-5 text-red-500" />
          Outbound SMTP Credentials Guide
        </h2>

        <div className="space-y-6">
          {/* Gmail Guide */}
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 text-[10px] font-bold rounded bg-red-500/15 text-red-500 font-mono">GMAIL</span>
              <h3 className="text-sm font-bold">How to generate a Gmail App Password</h3>
            </div>
            <ol className={`list-decimal list-inside text-xs space-y-1.5 pl-1 leading-relaxed ${theme === 'light' ? 'text-slate-600' : 'text-neutral-300'}`}>
              <li>Go to your Google Account Settings (<a href="https://myaccount.google.com" target="_blank" rel="noopener noreferrer" className="underline hover:text-red-500">myaccount.google.com</a>).</li>
              <li>Select <strong className="font-semibold">Security</strong> from the left-hand menu.</li>
              <li>Under "How you sign in to Google", ensure <strong className="font-semibold">2-Step Verification</strong> is enabled (this is required to generate app-specific passwords).</li>
              <li>Click on <strong className="font-semibold">2-Step Verification</strong>, scroll down to the bottom, and click on <strong className="font-semibold">App passwords</strong>.</li>
              <li>Enter a descriptive name (e.g., <code className="px-1.5 py-0.5 rounded bg-neutral-100 dark:bg-neutral-950 font-mono text-[10px]">Cold Outreach App</code>) and click <strong className="font-semibold">Create</strong>.</li>
              <li>Copy the generated <strong className="font-semibold text-red-500 font-mono">16-character password</strong> (e.g. <code className="font-mono bg-neutral-100 dark:bg-neutral-950 px-1 py-0.5 rounded text-red-400">abcd efgh ijkl mnop</code>). Do not include spaces when pasting it into your SMTP Configuration.</li>
            </ol>
            <div className={`p-3 rounded-xl text-[11px] mt-2 ${theme === 'light' ? 'bg-slate-50 text-slate-500 border border-slate-100' : 'bg-neutral-950 text-neutral-400 border border-neutral-800'}`}>
              <strong className="font-semibold">SMTP Settings to use:</strong> Host: <code className="font-mono">smtp.gmail.com</code> | Port: <code className="font-mono">587</code> | User: <code className="font-mono">your-gmail@gmail.com</code> | Secure: <code className="font-mono">STARTTLS (Enabled)</code>.
            </div>
          </div>

          <hr className="border-neutral-800/10 dark:border-neutral-800/40" />

          {/* Outlook Guide */}
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 text-[10px] font-bold rounded bg-blue-500/15 text-blue-500 font-mono">OUTLOOK / OFFICE 365</span>
              <h3 className="text-sm font-bold">How to generate a Microsoft Office 365 App Password</h3>
            </div>
            <ol className={`list-decimal list-inside text-xs space-y-1.5 pl-1 leading-relaxed ${theme === 'light' ? 'text-slate-600' : 'text-neutral-300'}`}>
              <li>Sign in to your Microsoft Account Security page (<a href="https://account.microsoft.com/security" target="_blank" rel="noopener noreferrer" className="underline hover:text-red-500">account.microsoft.com/security</a>).</li>
              <li>Click on <strong className="font-semibold">Advanced security options</strong>.</li>
              <li>Under the "App passwords" section, click <strong className="font-semibold">Create a new app password</strong>.</li>
              <li>Copy the displayed app password and click <strong className="font-semibold">Done</strong>.</li>
              <li>Paste this password into your Outbound SMTP Config in place of your primary login password.</li>
            </ol>
            <div className={`p-3 rounded-xl text-[11px] mt-2 ${theme === 'light' ? 'bg-slate-50 text-slate-500 border border-slate-100' : 'bg-neutral-950 text-neutral-400 border border-neutral-800'}`}>
              <strong className="font-semibold">SMTP Settings to use:</strong> Host: <code className="font-mono">smtp.office365.com</code> | Port: <code className="font-mono">587</code> | Secure: <code className="font-mono">STARTTLS (Enabled)</code>.
            </div>
          </div>
        </div>
      </div>

      {/* APIS SETUP GUIDE */}
      <div className={`p-6 sm:p-8 rounded-2xl border ${theme === 'light' ? 'bg-white border-slate-200 shadow-sm' : 'bg-neutral-900 border-neutral-800'}`}>
        <h2 className="text-lg font-bold mb-6 flex items-center gap-2.5">
          <KeyRound className="w-5 h-5 text-red-500" />
          API Credentials Sourcing Guide
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Mailboxlayer Guide */}
          <div className="space-y-3">
            <h3 className="text-sm font-bold flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-red-500"></span>
              Mailboxlayer Integration
            </h3>
            <p className={`text-xs leading-relaxed ${theme === 'light' ? 'text-slate-500' : 'text-neutral-400'}`}>
              Mailboxlayer provides advanced syntax validation, MX record detection, and catches common syntax typos in real-time.
            </p>
            <div className="space-y-1.5 pl-1">
              <span className="block text-xs font-semibold">How to obtain:</span>
              <ul className={`list-disc list-inside text-xs space-y-1 ${theme === 'light' ? 'text-slate-600' : 'text-neutral-300'}`}>
                <li>Navigate to <a href="https://mailboxlayer.com" target="_blank" rel="noopener noreferrer" className="underline hover:text-red-500 font-semibold">mailboxlayer.com</a>.</li>
                <li>Sign up for a Free Plan (provides 250 validation checks per month).</li>
                <li>Locate and copy your <strong className="font-mono">API Access Key</strong> inside your dashboard console.</li>
              </ul>
            </div>
          </div>

          {/* EmailAwesome Guide */}
          <div className="space-y-3">
            <h3 className="text-sm font-bold flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-red-500"></span>
              EmailAwesome Integration
            </h3>
            <p className={`text-xs leading-relaxed ${theme === 'light' ? 'text-slate-500' : 'text-neutral-400'}`}>
              EmailAwesome runs comprehensive SMTP-level live mailbox pinging to verify if a physical inbox is actively hosting messages.
            </p>
            <div className="space-y-1.5 pl-1">
              <span className="block text-xs font-semibold">How to obtain:</span>
              <ul className={`list-disc list-inside text-xs space-y-1 ${theme === 'light' ? 'text-slate-600' : 'text-neutral-300'}`}>
                <li>Navigate to <a href="https://emailawesome.com" target="_blank" rel="noopener noreferrer" className="underline hover:text-red-500 font-semibold">emailawesome.com</a>.</li>
                <li>Create an account or purchase subscription plans depending on validation batch sizes.</li>
                <li>Access your account settings or API section to generate your secret <strong className="font-mono">API Key</strong>.</li>
              </ul>
            </div>
          </div>
        </div>
      </div>

      {/* Frequently Asked Questions */}
      <div className={`p-6 rounded-2xl border ${theme === 'light' ? 'bg-slate-50 border-slate-200' : 'bg-neutral-950 border-neutral-800'}`}>
        <div className="flex items-center gap-2 mb-4">
          <HelpCircle className="w-5 h-5 text-red-500" />
          <h4 className="font-bold text-sm uppercase tracking-wider font-mono">Frequently Asked Questions</h4>
        </div>
        <div className="space-y-4 text-xs divide-y divide-neutral-800/10 dark:divide-neutral-800/60">
          <div className="pt-3 first:pt-0">
            <span className="font-bold block text-sm">Where do I paste my Mailboxlayer or EmailAwesome keys?</span>
            <span className={`block mt-1 leading-relaxed ${theme === 'light' ? 'text-slate-500' : 'text-neutral-400'}`}>
              Click your email profile address in the top-right header, select <strong className="font-bold">API Credentials</strong> (or click your Settings), paste your custom tokens, and hit <strong className="font-bold">Save</strong>. Once saved, validation checks will run directly against your keys.
            </span>
          </div>

          <div className="pt-3">
            <span className="font-bold block text-sm">Do I need admin access to use this system?</span>
            <span className={`block mt-1 leading-relaxed ${theme === 'light' ? 'text-slate-500' : 'text-neutral-400'}`}>
              No. Individual added users have complete access to Compose, Campaigns, Templates, Messages, and the MX Validator. Admin-only tabs like Logs and Admin Controls are safely locked to protect global security.
            </span>
          </div>

          <div className="pt-3">
            <span className="font-bold block text-sm">Is SMTP Server configuration secure?</span>
            <span className={`block mt-1 leading-relaxed ${theme === 'light' ? 'text-slate-500' : 'text-neutral-400'}`}>
              Yes. All credentials, tokens, and verification keys are parsed, isolated, and queried server-side. Private settings are never exposed or rendered inside the public web client logs.
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
