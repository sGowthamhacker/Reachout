/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { 
  Send, 
  Users, 
  CheckCircle2, 
  Percent, 
  Activity, 
  Loader2, 
  Clock, 
  ExternalLink 
} from 'lucide-react';
import { Campaign, SendLog } from '../types';
import { motion, AnimatePresence } from 'motion/react';

interface DashboardProps {
  campaigns: Campaign[];
  logs: SendLog[];
  setActiveTab: (tab: string) => void;
  setSelectedCampaignId?: (id: string) => void;
}

export default function Dashboard({ campaigns, logs, setActiveTab, setSelectedCampaignId }: DashboardProps) {
  // 1. Calculate live statistics
  const totalCampaigns = campaigns.length;
  const pendingScheduledCount = campaigns.filter(c => c.status === 'draft' && c.scheduledAt).length;

  // Calculate weighted average open rate for campaigns that have recipients
  const campaignsWithSent = campaigns.filter(c => c.sentCount > 0);
  const averageOpenRate = campaignsWithSent.length > 0
    ? Math.round(campaignsWithSent.reduce((sum, c) => sum + c.openRate, 0) / campaignsWithSent.length)
    : 0;

  // Filter out system/technical logs so stats only reflect real email outreach
  const outreachLogs = logs.filter(log => {
    return !(
      log.recipient === 'System' || 
      log.subject === 'Profile Update' || 
      log.subject === 'Handshake Verification' ||
      log.campaignName === 'SMTP Test'
    );
  });

  // Calculate true deliverability rate from outreach logs only
  const totalLogs = outreachLogs.length;
  const totalSent = totalLogs;
  const successLogs = outreachLogs.filter(l => l.status.toLowerCase() === 'success').length;
  const deliverabilityRate = totalLogs > 0
    ? Math.round((successLogs / totalLogs) * 100)
    : 98; // high default if no logs yet

  // Recent 4 campaigns
  const recentCampaigns = [...campaigns]
    .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
    .slice(0, 4);

  // Recent 5 outreach logs
  const recentLogs = [...outreachLogs]
    .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
    .slice(0, 5);

  const containerVariants = {
    hidden: { opacity: 0 },
    visible: { 
      opacity: 1, 
      transition: { 
        staggerChildren: 0.1 
      } 
    }
  };

  const itemVariants = {
    hidden: { opacity: 0, y: 30, filter: 'blur(4px)' },
    visible: { 
      opacity: 1, 
      y: 0, 
      filter: 'blur(0px)',
      transition: { duration: 0.5, ease: [0.22, 1, 0.36, 1] as any } 
    }
  };

  return (
    <motion.div 
      className="space-y-8" 
      id="dashboard-container"
      variants={containerVariants}
      initial="hidden"
      animate="visible"
    >
      {/* Dynamic Grid of Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-6">
        
        {/* Total Campaigns */}
        <motion.div variants={itemVariants}
          id="stat-campaigns"
          className="bg-neutral-900 border border-neutral-800 rounded-xl p-5 flex flex-col justify-between hover:border-neutral-700 transition duration-200"
        >
          <div className="flex justify-between items-start">
            <div>
              <p className="text-neutral-400 font-medium text-sm">Total Campaigns</p>
              <h3 className="text-3xl font-bold text-white tracking-tight mt-2">{totalCampaigns}</h3>
            </div>
            <div className="w-8 h-8 rounded-lg bg-neutral-800/50 flex items-center justify-center text-neutral-400 border border-neutral-700/50">
              <Send className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-4 flex items-center gap-1.5 text-xs text-neutral-400">
            <span className="text-green-500 font-semibold flex items-center gap-0.5">
              {campaigns.filter(c => c.status === 'sending').length} Active
            </span>
            <span>currently sending live</span>
          </div>
        </motion.div>

        {/* Scheduled / Pending Campaigns */}
        <motion.div variants={itemVariants}
          id="stat-pending-scheduled"
          className="bg-neutral-900 border border-neutral-800 rounded-xl p-5 flex flex-col justify-between hover:border-neutral-700 transition duration-200"
        >
          <div className="flex justify-between items-start">
            <div>
              <p className="text-neutral-400 font-medium text-sm">Scheduled Queue</p>
              <h3 className="text-3xl font-bold text-white tracking-tight mt-2">{pendingScheduledCount}</h3>
            </div>
            <div className="w-8 h-8 rounded-lg bg-neutral-900/50 flex items-center justify-center text-purple-400 border border-purple-500/20">
              <Clock className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-4 flex items-center gap-1.5 text-xs text-neutral-400">
            <span className="text-purple-400 font-semibold">
              Pending
            </span>
            <span>scheduled for automated dispatch</span>
          </div>
        </motion.div>

        {/* Total Emails Sent */}
        <motion.div variants={itemVariants}
          id="stat-emails-sent"
          className="bg-neutral-900 border border-neutral-800 rounded-xl p-5 flex flex-col justify-between hover:border-neutral-700 transition duration-200"
        >
          <div className="flex justify-between items-start">
            <div>
              <p className="text-neutral-400 font-medium text-sm">Emails Dispatched</p>
              <h3 className="text-3xl font-bold text-white tracking-tight mt-2">{totalSent}</h3>
            </div>
            <div className="w-8 h-8 rounded-lg bg-neutral-800/50 flex items-center justify-center text-neutral-400 border border-neutral-700/50">
              <Users className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-4 flex items-center gap-1.5 text-xs text-neutral-400">
            <span className="text-white font-medium">{outreachLogs.length} Total</span>
            <span>indexed logs</span>
          </div>
        </motion.div>

        {/* Open Rate with color grading rules (gold >= 80%, green >= 50%, red else) */}
        <motion.div variants={itemVariants}
          id="stat-open-rate"
          className="bg-neutral-900 border border-neutral-800 rounded-xl p-5 flex flex-col justify-between hover:border-neutral-700 transition duration-200"
        >
          <div className="flex justify-between items-start">
            <div>
              <p className="text-neutral-400 font-medium text-sm">Avg Open Rate</p>
              <div className="flex items-baseline gap-2 mt-2">
                <h3 className="text-3xl font-bold text-white tracking-tight">{averageOpenRate}%</h3>
                <span className={`text-[10px] font-bold tracking-wide uppercase px-2 py-0.5 rounded border ${
                  averageOpenRate >= 80 
                    ? 'bg-yellow-500/10 text-yellow-500 border-yellow-500/20' 
                    : averageOpenRate >= 50 
                    ? 'bg-green-500/10 text-green-500 border-green-500/20' 
                    : 'bg-red-500/10 text-red-500 border-red-500/20'
                }`}>
                  {averageOpenRate >= 80 ? 'Gold' : averageOpenRate >= 50 ? 'Healthy' : 'Needs Work'}
                </span>
              </div>
            </div>
            <div className="w-8 h-8 rounded-lg bg-neutral-800/50 flex items-center justify-center text-neutral-400 border border-neutral-700/50">
              <Percent className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-4 flex items-center gap-1.5 text-xs text-neutral-400">
            Based on {campaignsWithSent.length} active campaign{campaignsWithSent.length === 1 ? '' : 's'}
          </div>
        </motion.div>

        {/* Deliverability Rate */}
        <motion.div variants={itemVariants}
          id="stat-deliverability"
          className="bg-neutral-900 border border-neutral-800 rounded-xl p-5 flex flex-col justify-between hover:border-neutral-700 transition duration-200"
        >
          <div className="flex justify-between items-start">
            <div>
              <p className="text-neutral-400 font-medium text-sm">Deliverability</p>
              <h3 className="text-3xl font-bold text-green-500 tracking-tight mt-2">{deliverabilityRate}%</h3>
            </div>
            <div className="w-8 h-8 rounded-lg bg-green-500/10 flex items-center justify-center text-green-500 border border-green-500/20">
              <CheckCircle2 className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-4">
            <div className="w-full bg-neutral-800 h-1.5 rounded-full overflow-hidden">
              <div 
                className="bg-green-500 h-full rounded-full transition-all duration-500 shadow-[0_0_8px_rgba(34,197,94,0.5)]" 
                style={{ width: `${deliverabilityRate}%` }}
              />
            </div>
          </div>
        </motion.div>

      </div>

      {/* Main Core Layout Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Recent Campaigns Column (Left 2 cols on wide display) */}
        <motion.div variants={itemVariants} className="lg:col-span-2">
          <div className="bg-neutral-900 border border-neutral-800 rounded-xl overflow-hidden flex flex-col" id="recent-campaigns-panel">
            <div className="px-6 py-5 border-b border-neutral-800 flex justify-between items-center bg-neutral-900/50">
              <h3 className="font-bold text-white">Recent Deployments</h3>
              <button 
                id="view-all-campaigns"
                onClick={() => setActiveTab('campaigns')}
                className="text-xs font-medium text-neutral-400 hover:text-white transition-colors"
              >
                View All
              </button>
            </div>
            
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-neutral-900/30 text-xs text-neutral-400 border-b border-neutral-800">
                    <th className="px-6 py-4 font-medium uppercase tracking-wider">Campaign</th>
                    <th className="px-6 py-4 font-medium uppercase tracking-wider">Status</th>
                    <th className="px-6 py-4 font-medium uppercase tracking-wider">Progress</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-800 text-sm">
                  {recentCampaigns.map((camp) => {
                    const percent = camp.totalRecipients > 0 
                      ? Math.round((camp.sentCount / camp.totalRecipients) * 100) 
                      : 0;
                    return (
                      <tr key={camp.id} className="hover:bg-neutral-800/20 transition-colors group">
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-3">
                            <div className="w-8 h-8 rounded-full bg-neutral-800 flex items-center justify-center text-neutral-400 border border-neutral-700">
                              <Send className="w-4 h-4" />
                            </div>
                            <div>
                              <p className="text-white font-medium">{camp.name}</p>
                              <p className="text-xs text-neutral-500 mt-0.5">{camp.totalRecipients} contacts · {camp.tag}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <span className={`inline-flex items-center px-2 py-1 rounded text-[10px] font-bold tracking-wide uppercase border ${
                            camp.status === 'completed'
                              ? 'bg-blue-500/10 text-blue-500 border-blue-500/20'
                              : camp.status === 'sending'
                              ? 'bg-green-500/10 text-green-500 border-green-500/20 animate-pulse'
                              : camp.status === 'paused'
                              ? 'bg-yellow-500/10 text-yellow-500 border-yellow-500/20'
                              : 'bg-neutral-800 text-neutral-400 border-neutral-700'
                          }`}>
                            {camp.status}
                          </span>
                        </td>
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-3">
                            <div className="w-24 bg-neutral-800 rounded-full h-1.5 overflow-hidden">
                              <div 
                                className="bg-white h-full rounded-full" 
                                style={{ width: `${percent}%` }}
                              />
                            </div>
                            <span className="text-xs font-medium text-neutral-400">{percent}%</span>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                  {recentCampaigns.length === 0 && (
                    <tr>
                      <td colSpan={3} className="text-center py-8 text-neutral-500">
                        No campaigns created yet. Click "Compose" to get started.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </motion.div>

        {/* Live Send Log Registry (Right 1 col) */}
        <motion.div variants={itemVariants} className="bg-neutral-900 border border-neutral-800 rounded-xl overflow-hidden flex flex-col" id="live-log-feed">
          <div className="px-6 py-5 border-b border-neutral-800 flex items-center justify-between bg-neutral-900/50">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
              <h3 className="font-bold text-white">Live Dispatches</h3>
            </div>
            <button 
              id="view-all-logs"
              onClick={() => setActiveTab('logs')}
              className="text-xs font-medium text-neutral-400 hover:text-white transition-colors"
            >
              View All
            </button>
          </div>
          
          <div className="p-6 flex-1 overflow-y-auto">
            <div className="space-y-4">
              <AnimatePresence initial={false}>
                {recentLogs.map((log) => (
                  <motion.div
                    key={log.id}
                    initial={{ opacity: 0, x: 20, height: 0 }}
                    animate={{ opacity: 1, x: 0, height: 'auto' }}
                    exit={{ opacity: 0, x: -20, height: 0 }}
                    transition={{ type: "spring", stiffness: 500, damping: 30 }}
                    className="flex gap-4"
                  >
                    <div className="mt-1 shrink-0">
                      <div className={`w-4 h-4 rounded-full flex items-center justify-center text-white shadow-lg ${
                        log.status.toLowerCase() === 'success' ? 'bg-emerald-500 shadow-emerald-500/20' :
                        log.status.toLowerCase() === 'failed' ? 'bg-red-500 shadow-red-500/20' :
                        'bg-neutral-600'
                      }`}>
                         {log.status.toLowerCase() === 'success' ? (
                             <svg className="w-2.5 h-2.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round">
                                 <polyline points="20 6 9 17 4 12" />
                             </svg>
                         ) : log.status.toLowerCase() === 'failed' ? (
                             <svg className="w-2.5 h-2.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round">
                                <path d="M18 6L6 18M6 6l12 12" />
                             </svg>
                         ) : null}
                      </div>
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-white truncate">{log.recipient}</p>
                      <p className="text-xs text-neutral-400 mt-0.5 truncate">{log.subject}</p>
                      <div className="flex items-center gap-2 mt-1">
                        <p className="text-[10px] text-neutral-500 uppercase tracking-wider">
                          {new Date(log.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: true })}
                        </p>
                        {log.error && (
                          <span className="text-[10px] text-red-500 truncate">- {log.error}</span>
                        )}
                      </div>
                    </div>
                  </motion.div>
                ))}
              </AnimatePresence>
              {recentLogs.length === 0 && (
                <div className="flex flex-col items-center justify-center py-12 text-neutral-500">
                  <Activity className="w-8 h-8 opacity-40 mb-2 stroke-[1.5]" />
                  <p className="text-xs">No dispatches logged yet.</p>
                </div>
              )}
            </div>
          </div>
        </motion.div>

      </div>
    </motion.div>
  );
}
