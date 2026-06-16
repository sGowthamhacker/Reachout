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
  LogOut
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
}

export default function Sidebar({ activeTab, setActiveTab, theme, toggleTheme, onLogout }: SidebarProps) {
  const menuItems = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'compose', label: 'Compose', icon: PenTool },
    { id: 'campaigns', label: 'Campaigns', icon: Send },
    { id: 'mx-valid', label: 'MX Validator', icon: ShieldCheck },
    { id: 'templates', label: 'Templates', icon: FileCode },
    { id: 'messages', label: 'Messages', icon: MessageSquare },
    { id: 'logs', label: 'Send Logs', icon: History },
    { id: 'validation-logs', label: 'Validation Logs', icon: CheckCircle2 },
  ];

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
            return (
              <button
                key={item.id}
                id={`nav-${item.id}`}
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors group ${
                  isActive
                    ? 'bg-neutral-800/50 text-white border border-neutral-700/50 shadow-sm'
                    : 'text-neutral-400 hover:text-white hover:bg-neutral-800/30 border border-transparent'
                }`}
              >
                <Icon className={`w-5 h-5 ${isActive ? 'text-red-500' : 'text-neutral-500'}`} />
                <span>{item.label}</span>
                {item.id === 'compose' && (
                  <span className="ml-auto text-[10px] bg-red-500/10 text-red-500 px-1.5 py-0.5 rounded font-mono border border-red-500/20">
                    LIVE
                  </span>
                )}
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
