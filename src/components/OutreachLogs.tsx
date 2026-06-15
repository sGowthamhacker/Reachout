/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { 
  History, 
  Trash2, 
  CheckCircle2, 
  AlertCircle, 
  Search, 
  Mail,
  AlertTriangle,
  RefreshCw
} from 'lucide-react';
import { SendLog } from '../types';

interface OutreachLogsProps {
  logs: SendLog[];
  onClearLogs: () => Promise<void>;
  onRefreshLogs?: () => Promise<void>;
  addToast: (message: string, type: 'success' | 'error') => void;
}

export default function OutreachLogs({ logs, onClearLogs, onRefreshLogs, addToast }: OutreachLogsProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'success' | 'failed'>('all');
  const [isClearing, setIsClearing] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);

  // Filter logs based on search and status
  const filteredLogs = logs.filter(log => {
    const matchesSearch = 
      log.recipient.toLowerCase().includes(searchTerm.toLowerCase()) ||
      log.subject.toLowerCase().includes(searchTerm.toLowerCase()) ||
      log.campaignName.toLowerCase().includes(searchTerm.toLowerCase());

    const matchesStatus = 
      statusFilter === 'all' || 
      log.status === statusFilter;

    return matchesSearch && matchesStatus;
  });

  const handleClear = async () => {
    setIsClearing(true);
    try {
      await onClearLogs();
      if (onRefreshLogs) await onRefreshLogs(); // Ensure state is synced after clearing
      addToast('Logs cleared', 'success');
    } catch (e) {
      console.error('Error clearing:', e);
      addToast('Failed to clear logs', 'error');
    } finally {
      setIsClearing(false);
      setConfirmClear(false);
    }
  };

  const handleRefresh = async () => {
    if (onRefreshLogs) {
        setIsRefreshing(true);
        try {
            await onRefreshLogs();
            addToast('Logs refreshed', 'success');
        } catch(e) {
            addToast('Failed to refresh logs', 'error');
        }
        setIsRefreshing(false);
    }
  }

  return (
    <div className="space-y-6" id="logs-container">
      
      {/* Header and Controls */}
      <div className="bg-neutral-900 border border-neutral-800 p-6 rounded-xl flex flex-col md:flex-row gap-4 justify-between items-center">
        <div>
          <div className="flex items-center gap-3">
            <h2 className="text-2xl font-bold text-white">Outreach Logs</h2>
            <span className="text-xs bg-red-500/10 text-red-500 border border-red-500/20 px-2.5 py-1 rounded font-medium">
              {logs.length} Total
            </span>
          </div>
          <p className="text-sm text-neutral-400 mt-1">Real-time receipt diagnostics for past outreach sessions.</p>
        </div>

        <div className="flex gap-2 items-center">
            <button
            onClick={handleRefresh}
            disabled={isRefreshing}
            className="flex items-center justify-center gap-2 px-4 py-2 bg-neutral-800 border border-neutral-700 rounded-lg text-sm font-medium transition-colors cursor-pointer hover:border-neutral-500 hover:text-white text-neutral-400"
            >
            <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin' : ''}`} />
            </button>
            {confirmClear ? (
              <div className="flex gap-1.5 items-center bg-neutral-950 border border-neutral-800 p-1 rounded-lg animate-fadeIn">
                <span className="text-xs text-red-500 font-mono px-2">Permanently delete ALL logs?</span>
                <button
                  onClick={handleClear}
                  disabled={isClearing}
                  className="px-3 py-1.5 bg-red-600 hover:bg-red-700 text-white rounded-md text-xs font-semibold cursor-pointer transition-colors"
                >
                  {isClearing ? 'Clearing...' : 'Yes, delete'}
                </button>
                <button
                  onClick={() => setConfirmClear(false)}
                  disabled={isClearing}
                  className="px-3 py-1.5 bg-neutral-800 hover:bg-neutral-700 text-neutral-300 rounded-md text-xs font-semibold cursor-pointer transition-all"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
              id="clear-logs-btn"
              onClick={() => setConfirmClear(true)}
              disabled={isClearing || logs.length === 0}
              className={`flex items-center justify-center gap-2 px-4 py-2 bg-neutral-800 border border-neutral-700 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                  logs.length === 0 
                  ? 'opacity-50 cursor-not-allowed' 
                  : 'hover:border-red-500/50 hover:text-red-500 text-neutral-400'
              }`}
              >
              <Trash2 className="w-4 h-4" /> <span>Clear All</span>
              </button>
            )}
        </div>
      </div>

      {/* Filters */}
      <div className="bg-neutral-900 border border-neutral-800 p-4 rounded-xl flex flex-col md:flex-row gap-4 justify-between items-center">
        <div className="relative w-full md:w-96">
          <input 
            type="text" 
            placeholder="Search logs..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full bg-neutral-800 border border-neutral-700 focus:border-red-500 rounded-lg pl-10 pr-4 py-2.5 text-sm text-white placeholder-neutral-500 outline-none transition-colors"
          />
          <Search className="w-4 h-4 text-neutral-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
        </div>

        <div className="flex gap-2 w-full md:w-auto overflow-x-auto">
          {(['all', 'success', 'failed'] as const).map((status) => (
            <button
              key={status}
              onClick={() => setStatusFilter(status)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium capitalize transition-colors whitespace-nowrap ${
                statusFilter === status 
                  ? status === 'success' ? 'bg-green-500/20 text-green-400' : status === 'failed' ? 'bg-red-500/20 text-red-500' : 'bg-neutral-700 text-white'
                  : 'bg-neutral-800 text-neutral-400 hover:text-neutral-200'
              }`}
            >
              {status}
            </button>
          ))}
        </div>
      </div>

      {/* Table */}
      <div className="bg-neutral-900 border border-neutral-800 rounded-xl overflow-hidden" id="logs-table-card">
        <table className="w-full text-left text-sm text-neutral-400">
          <thead>
            <tr className="border-b border-neutral-800 text-xs font-medium text-neutral-400 bg-neutral-900/50">
              <th className="p-4">RECIPIENT</th>
              <th className="p-4">SUBJECT / ERROR</th>
              <th className="p-4">CAMPAIGN</th>
              <th className="p-4">TIME</th>
              <th className="p-4 text-right">STATUS</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-800">
            {filteredLogs.length > 0 ? (
              filteredLogs.map(log => (
                <tr key={log.id} className="hover:bg-neutral-800/50 transition-colors">
                  <td className="p-4 flex items-center gap-2 text-white font-medium">
                    <Mail className="w-4 h-4 text-neutral-500" />
                    {log.recipient}
                  </td>
                  <td className="p-4">
                    <span className="text-neutral-300 block truncate max-w-sm">{log.subject}</span>
                    {log.error && <span className="text-xs text-red-500 italic block mt-1">🚨 {log.error}</span>}
                  </td>
                  <td className="p-4 text-xs">{log.campaignName || 'Manual'}</td>
                  <td className="p-4 text-neutral-500 text-xs">
                    {new Date(log.timestamp).toLocaleString()}
                  </td>
                  <td className="p-4 text-right">
                    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-medium border ${
                      log.status === 'success' ? 'bg-green-500/10 text-green-500 border-green-500/20' : 'bg-red-500/10 text-red-500 border-red-500/20'
                    }`}>
                      {log.status === 'success' ? <CheckCircle2 className="w-3 h-3" /> : <AlertTriangle className="w-3 h-3" />}
                      {log.status.toUpperCase()}
                    </span>
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={5} className="text-center py-12 text-neutral-500">No logs found matching criteria.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
