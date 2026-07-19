/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { 
  LayoutDashboard, 
  PenTool, 
  Send, 
  FileCode, 
  History,
  MessageSquare,
  ShieldCheck,
  CheckCircle2,
  Sun,
  Moon,
  LogOut,
  Settings,
  Lock,
  BookOpen
} from 'lucide-react';
import { SMTPSettings } from '../types';

interface SidebarProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  smtpSettings: SMTPSettings;
  isConnected: boolean;
  theme: 'dark' | 'light';
  toggleTheme: () => void;
  onLogout?: () => void;
  userRole?: 'admin' | 'user';
}

export default function Sidebar({ activeTab, setActiveTab, theme, toggleTheme, onLogout, userRole = 'admin', isConnected }: SidebarProps) {
  const allMenuItems = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'compose', label: 'Compose', icon: PenTool },
    { id: 'mx-valid', label: 'MX Validator', icon: ShieldCheck },
    { id: 'campaigns', label: 'Campaigns', icon: Send },
    { id: 'templates', label: 'Templates', icon: FileCode },
    { id: 'messages', label: 'Messages', icon: MessageSquare, premium: true },
    { id: 'setup-guide', label: 'Setup Guide', icon: BookOpen },
    { id: 'logs', label: 'Send Logs', icon: History, adminOnly: true },
    { id: 'validation-logs', label: 'Validation Logs', icon: CheckCircle2, adminOnly: true }
  ];

  const menuItems = allMenuItems.filter(item => userRole === 'admin' || !item.adminOnly);

  return (
    <aside 
      id="app-sidebar"
      className="w-full h-full bg-[#111111] flex flex-col shrink-0 select-none border-r border-[#1e1e1e]"
    >
      <div className="flex-1 py-4 overflow-y-auto">
        {/* Navigation Menu */}
        <nav className="px-3 space-y-1">
          {menuItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            const isLocked = !isConnected && userRole !== 'user' && item.id !== 'smtp' && item.id !== 'setup-guide';

            return (
              <button
                key={item.id}
                id={`nav-${item.id}`}
                disabled={isLocked}
                onClick={() => {
                  if (!isLocked) {
                    setActiveTab(item.id);
                  }
                }}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors group relative ${
                  isActive
                    ? 'bg-neutral-800/50 text-white border border-neutral-700/50 shadow-sm'
                    : isLocked
                    ? 'text-neutral-600 cursor-not-allowed border border-transparent opacity-50'
                    : 'text-neutral-400 hover:text-white hover:bg-neutral-800/30 border border-transparent'
                }`}
              >
                <Icon className={`w-5 h-5 ${isActive ? 'text-red-500' : isLocked ? 'text-neutral-700' : 'text-neutral-500'}`} />
                <span>{item.label}</span>
                {isLocked ? (
                  <Lock className="w-3.5 h-3.5 ml-auto text-neutral-600" />
                ) : (item as any).premium && userRole === 'user' ? (
                  <span className="ml-auto flex items-center gap-1 text-[9px] bg-amber-500/10 text-amber-500 px-1.5 py-0.5 rounded font-mono border border-amber-500/20 uppercase font-bold tracking-wider">
                    <Lock className="w-2.5 h-2.5" /> PRO
                  </span>
                ) : item.id === 'compose' ? (
                  <span className="ml-auto text-[10px] bg-red-500/10 text-red-500 px-1.5 py-0.5 rounded font-mono border border-red-500/20">
                    LIVE
                  </span>
                ) : null}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Styled Theme Switcher Toggle at the Bottom */}
      <div className="p-4 border-t border-neutral-800/60 space-y-3" id="sidebar-footer-panel">
        <button
          onClick={toggleTheme}
          id="theme-toggle-btn"
          className="w-full flex items-center justify-between gap-2 px-3 py-2 bg-neutral-900/60 hover:bg-neutral-800/40 border border-neutral-800 hover:border-neutral-700 transition-all cursor-pointer font-medium rounded-lg"
          title={`Switch to ${theme === 'dark' ? 'Light' : 'Dark'} Mode`}
        >
          <div className="flex items-center gap-2">
            {theme === 'dark' ? (
              <>
                <Moon className="w-4 h-4 text-purple-400" />
                <span className="text-xs text-neutral-300">Dark Mode</span>
              </>
            ) : (
              <>
                <Sun className="w-4 h-4 text-amber-500" />
                <span className="text-xs text-neutral-300">Light Mode</span>
              </>
            )}
          </div>
          <div className={`w-8 h-4 rounded-full p-0.5 transition-colors duration-200 ${theme === 'light' ? 'bg-amber-500' : 'bg-purple-600'}`}>
            <div className={`w-3 h-3 rounded-full bg-white transition-all duration-200 ${theme === 'light' ? 'translate-x-4' : 'translate-x-0'}`} />
          </div>
        </button>

        {onLogout && (
          <button 
            onClick={onLogout}
            className="w-full flex items-center gap-3 px-3 py-2 text-sm text-red-500/80 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-all"
          >
            <LogOut className="w-4 h-4" />
            <span>Terminate Session</span>
          </button>
        )}
      </div>
    </aside>
  );
}
