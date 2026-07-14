/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  History, 
  Trash2, 
  CheckCircle2, 
  AlertCircle, 
  Search, 
  Mail,
  AlertTriangle,
  RefreshCw,
  X,
  ChevronDown,
  ChevronUp,
  Clock,
  Calendar,
  ChevronLeft,
  ChevronRight
} from 'lucide-react';
import { SendLog, Campaign } from '../types';

interface OutreachLogsProps {
  logs: SendLog[];
  campaigns?: Campaign[];
  onClearLogs: () => Promise<void>;
  onRefreshLogs?: () => Promise<void>;
  onDeleteLogs?: (logIds: string[]) => Promise<void>;
  addToast: (message: string, type: 'success' | 'error') => void;
}

export default function OutreachLogs({ 
  logs, 
  campaigns = [], 
  onClearLogs, 
  onRefreshLogs, 
  onDeleteLogs,
  addToast 
}: OutreachLogsProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'success' | 'failed'>('all');
  const [isClearing, setIsClearing] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isDeletingSelected, setIsDeletingSelected] = useState(false);
  const [selectedLogIds, setSelectedLogIds] = useState<string[]>([]);
  const [selectionModeActive, setSelectionModeActive] = useState(false);
  const [longPressTimeout, setLongPressTimeout] = useState<any>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const [sortOrder, setSortOrder] = useState<'desc' | 'asc'>('desc');
  
  // Tab selector for Outreach Logs: 'sent' (finished) vs 'pending' (scheduled)
  const [logTab, setLogTab] = useState<'sent' | 'pending'>('sent');

  // Compute pending logs dynamically from scheduled campaigns (status === 'draft' and scheduledAt is present)
  const scheduledCampaigns = campaigns.filter(c => c.status === 'draft' && c.scheduledAt);
  const pendingLogs: SendLog[] = [];
  scheduledCampaigns.forEach(camp => {
    (camp.recipients || []).forEach((recipient, idx) => {
      pendingLogs.push({
        id: `pending-${camp.id}-${idx}`,
        recipient,
        subject: camp.subject,
        campaignName: camp.name,
        status: 'pending',
        timestamp: camp.scheduledAt || new Date().toISOString()
      });
    });
  });

  const activeLogs = logTab === 'sent' ? logs : pendingLogs;

  // Filter and sort logs based on search, status, and type (exclude system/test logs)
  const filteredLogs = activeLogs
    .filter(log => {
      // Filter out technical system logs for transparency in the main outreach view per user request
      const isSystemLog = 
        log.recipient === 'System' || 
        log.subject === 'Profile Update' || 
        log.subject === 'Handshake Verification' ||
        log.campaignName === 'SMTP Test';

      if (isSystemLog) return false;

      const matchesSearch = 
        log.recipient.toLowerCase().includes(searchTerm.toLowerCase()) ||
        log.subject.toLowerCase().includes(searchTerm.toLowerCase()) ||
        log.campaignName.toLowerCase().includes(searchTerm.toLowerCase());

      const matchesStatus = 
        logTab === 'pending' || // no status filter needed on scheduled tab as they are all pending
        statusFilter === 'all' || 
        log.status.toLowerCase() === statusFilter.toLowerCase();

      return matchesSearch && matchesStatus;
    })
    .sort((a, b) => {
      const timeA = new Date(a.timestamp).getTime();
      const timeB = new Date(b.timestamp).getTime();
      return sortOrder === 'desc' ? timeB - timeA : timeA - timeB;
    });

  // Pagination states
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 15;

  // Reset page when filter/tab/search changes
  React.useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, statusFilter, logTab, sortOrder]);

  // Reset selected items when filters, tab, search, or page changes
  React.useEffect(() => {
    setSelectedLogIds([]);
  }, [searchTerm, statusFilter, logTab, sortOrder, currentPage]);

  // Turn off selection mode when selection is empty
  React.useEffect(() => {
    if (selectedLogIds.length === 0) {
      setSelectionModeActive(false);
    }
  }, [selectedLogIds]);

  const totalPages = Math.ceil(filteredLogs.length / itemsPerPage);
  const indexOfLastItem = currentPage * itemsPerPage;
  const indexOfFirstItem = indexOfLastItem - itemsPerPage;
  const currentLogs = filteredLogs.slice(indexOfFirstItem, indexOfLastItem);

  const handleClear = async () => {
    setIsClearing(true);
    try {
      await onClearLogs();
      if (onRefreshLogs) await onRefreshLogs(); // Ensure state is synced after clearing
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
      <div className="bg-neutral-900 border border-neutral-800 p-4 sm:p-6 rounded-xl flex flex-col sm:flex-row gap-4 justify-between items-stretch sm:items-center w-full">
        <div>
          <div className="flex flex-wrap items-center gap-2 sm:gap-3">
            <h2 className="text-xl sm:text-2xl font-bold text-white">Outreach Logs</h2>
            <span className="text-xs bg-red-500/10 text-red-500 border border-red-500/20 px-2.5 py-1 rounded font-medium">
              {filteredLogs.length} Total
            </span>
            {logTab === 'sent' && !selectionModeActive && (
              <span className="text-[10px] sm:text-xs text-neutral-400 bg-neutral-950/40 border border-neutral-800/80 px-2.5 py-1 rounded-full flex items-center gap-1.5 font-medium select-none shadow-sm">
                <span className="w-1.5 h-1.5 rounded-full bg-red-500/80 animate-pulse" />
                <span>Hold click row to select multiple</span>
              </span>
            )}
          </div>
          <p className="text-xs sm:text-sm text-neutral-400 mt-1">Real-time receipt diagnostics for past outreach sessions.</p>
        </div>

        <div className="flex flex-wrap gap-2 items-center justify-start sm:justify-end w-full sm:w-auto">
            <button
            onClick={handleRefresh}
            disabled={isRefreshing}
            className="flex items-center justify-center gap-2 px-4 py-2 bg-neutral-800 border border-neutral-700 rounded-lg text-sm font-medium transition-colors cursor-pointer hover:border-neutral-500 hover:text-white text-neutral-400 shrink-0"
            >
            <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin' : ''}`} />
            </button>
            {confirmClear ? (
              <div className="flex flex-wrap gap-1.5 items-center bg-neutral-950 border border-neutral-800 p-1 rounded-lg animate-fadeIn w-full sm:w-auto justify-between sm:justify-start">
                <span className="text-[11px] text-red-500 font-mono px-2">Delete ALL logs?</span>
                <div className="flex gap-1.5">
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
              </div>
            ) : (
              <button
              id="clear-logs-btn"
              onClick={() => setConfirmClear(true)}
              disabled={isClearing || logs.length === 0}
              className={`flex items-center justify-center gap-2 px-4 py-2 bg-neutral-800 border border-neutral-700 rounded-lg text-sm font-medium transition-colors cursor-pointer shrink-0 ${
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

      {/* Log Type Tab switcher (Sent vs Scheduled/Pending) */}
      <div className="flex bg-neutral-900 p-1.5 rounded-xl border border-neutral-800 max-w-lg">
        <button
          onClick={() => setLogTab('sent')}
          className={`flex-1 py-2 px-4 rounded-lg text-xs font-semibold uppercase tracking-wider transition-all flex items-center justify-center gap-2 ${
            logTab === 'sent'
              ? 'bg-neutral-800 text-white border border-neutral-700 shadow-sm'
              : 'text-neutral-400 hover:text-white'
          }`}
        >
          <History className="w-4 h-4 text-emerald-500" />
          <span>Sent Logs ({logs.filter(log => {
            const isSystemLog = 
              log.recipient === 'System' || 
              log.subject === 'Profile Update' || 
              log.subject === 'Handshake Verification' ||
              log.campaignName === 'SMTP Test';
            return !isSystemLog;
          }).length})</span>
        </button>
        <button
          onClick={() => setLogTab('pending')}
          className={`flex-1 py-2 px-4 rounded-lg text-xs font-semibold uppercase tracking-wider transition-all flex items-center justify-center gap-2 ${
            logTab === 'pending'
              ? 'bg-neutral-800 text-white border border-neutral-700 shadow-sm'
              : 'text-neutral-400 hover:text-white'
          }`}
        >
          <Clock className="w-4 h-4 text-purple-400" />
          <span>Scheduled Queue ({pendingLogs.length})</span>
        </button>
      </div>

      {/* Filters */}
      <div className="bg-neutral-900 border border-neutral-800 p-4 rounded-xl flex flex-col sm:flex-row gap-4 justify-between items-stretch sm:items-center">
        <div className="relative w-full sm:w-64 md:w-96">
          <input 
            type="text" 
            placeholder={logTab === 'pending' ? "Search scheduled..." : "Search logs..."}
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full bg-neutral-800 border border-neutral-700 focus:border-red-500 rounded-lg pl-10 pr-4 py-2.5 text-sm text-white placeholder-neutral-500 outline-none transition-colors"
          />
          <Search className="w-4 h-4 text-neutral-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
        </div>

        {logTab === 'sent' ? (
          <div className="flex gap-2 w-full sm:w-auto overflow-x-auto scrollbar-none pb-0.5 sm:pb-0">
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
        ) : (
          <div className="text-xs text-neutral-400 bg-neutral-800 px-3 py-1.5 rounded-lg font-medium flex items-center gap-1.5 border border-neutral-700 select-none">
            <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
            <span>All status: Pending dispatch</span>
          </div>
        )}
      </div>

      {/* Bulk Actions Banner */}
      <AnimatePresence>
        {selectedLogIds.length > 0 && (
          <motion.div
            initial={{ opacity: 0, height: 0, y: -10 }}
            animate={{ opacity: 1, height: 'auto', y: 0 }}
            exit={{ opacity: 0, height: 0, y: -10 }}
            className="bg-red-950/20 border border-red-900/30 p-4 rounded-xl flex items-center justify-between gap-4 overflow-hidden"
          >
            <div className="flex items-center gap-3">
              <span className="w-2.5 h-2.5 rounded-full bg-red-500 animate-pulse animate-duration-1000" />
              <span className="text-sm font-semibold text-red-400">
                {selectedLogIds.length} {selectedLogIds.length === 1 ? 'log' : 'logs'} selected
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setSelectedLogIds([])}
                className="px-3 py-1.5 hover:bg-neutral-800 text-neutral-400 hover:text-white rounded-lg text-xs font-semibold cursor-pointer transition-all"
              >
                Clear Selection
              </button>
              <button
                onClick={async () => {
                  if (onDeleteLogs) {
                    setIsDeletingSelected(true);
                    try {
                      await onDeleteLogs(selectedLogIds);
                      setSelectedLogIds([]);
                    } catch (err) {
                      addToast('Failed to delete selected logs', 'error');
                    } finally {
                      setIsDeletingSelected(false);
                    }
                  }
                }}
                disabled={isDeletingSelected}
                className="px-4 py-1.5 bg-red-600 hover:bg-red-500 disabled:opacity-50 text-white rounded-lg text-xs font-black uppercase tracking-wider flex items-center gap-1.5 shadow-lg shadow-red-950/20 cursor-pointer transition-all"
              >
                {isDeletingSelected ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    <span>Deleting...</span>
                  </>
                ) : (
                  <>
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Delete Selected</span>
                  </>
                )}
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Table */}
      <div className="bg-neutral-900 border border-neutral-800 rounded-xl overflow-x-auto" id="logs-table-card">
        <table className="w-full text-left text-sm text-neutral-400 min-w-[700px]">
          <thead>
            <tr className="border-b border-neutral-800 text-xs font-medium text-neutral-400 bg-neutral-900/50">
              {logTab === 'sent' && selectionModeActive && (
                <th className="p-4 w-12 text-center animate-fadeIn">
                  <input
                    type="checkbox"
                    checked={currentLogs.length > 0 && currentLogs.every(log => selectedLogIds.includes(log.id))}
                    onChange={(e) => {
                      if (e.target.checked) {
                        const newSelected = Array.from(new Set([...selectedLogIds, ...currentLogs.map(l => l.id)]));
                        setSelectedLogIds(newSelected);
                      } else {
                        const currentIds = currentLogs.map(l => l.id);
                        setSelectedLogIds(selectedLogIds.filter(id => !currentIds.includes(id)));
                      }
                    }}
                    className="w-4 h-4 rounded border-neutral-700 bg-neutral-800 text-red-500 focus:ring-red-500 focus:ring-offset-neutral-900 cursor-pointer"
                  />
                </th>
              )}
              <th className="p-4 min-w-[180px]">RECIPIENT</th>
              <th className="p-4 min-w-[240px]">SUBJECT / ERROR</th>
              <th className="p-4 min-w-[120px]">CAMPAIGN</th>
              <th className="p-4 min-w-[150px]">
                <button
                  onClick={() => setSortOrder(prev => prev === 'desc' ? 'asc' : 'desc')}
                  className="flex items-center gap-1.5 hover:text-white transition-colors focus:outline-none font-medium uppercase text-xs cursor-pointer"
                  title={`Sorted ${sortOrder === 'desc' ? 'Newest first' : 'Oldest first'}. Click to toggle.`}
                >
                  <span>TIME</span>
                  {sortOrder === 'desc' ? (
                    <ChevronDown className="w-4 h-4 text-red-500 shrink-0" />
                  ) : (
                    <ChevronUp className="w-4 h-4 text-red-500 shrink-0" />
                  )}
                </button>
              </th>
              <th className="p-4 min-w-[100px] text-right">STATUS</th>
              {logTab === 'sent' && <th className="p-4 w-16 text-right">ACTIONS</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-800">
            <AnimatePresence mode="popLayout">
            {currentLogs.length > 0 ? (
              currentLogs.map(log => {
                const isSelected = selectedLogIds.includes(log.id);

                const handleStart = (e: React.MouseEvent | React.TouchEvent) => {
                  if (logTab !== 'sent') return;
                  if (longPressTimeout) clearTimeout(longPressTimeout);

                  const timeout = setTimeout(() => {
                    setSelectionModeActive(true);
                    setSelectedLogIds(prev => {
                      if (!prev.includes(log.id)) {
                        return [...prev, log.id];
                      }
                      return prev;
                    });
                    if (navigator.vibrate) {
                      navigator.vibrate(50);
                    }
                  }, 600);
                  setLongPressTimeout(timeout);
                };

                const handleEnd = () => {
                  if (longPressTimeout) {
                    clearTimeout(longPressTimeout);
                    setLongPressTimeout(null);
                  }
                };

                const handleClick = (e: React.MouseEvent) => {
                  if (logTab !== 'sent') return;
                  
                  if (selectionModeActive) {
                    e.preventDefault();
                    e.stopPropagation();
                    setSelectedLogIds(prev => {
                      if (prev.includes(log.id)) {
                        return prev.filter(id => id !== log.id);
                      } else {
                        return [...prev, log.id];
                      }
                    });
                  }
                };

                return (
                  <motion.tr 
                    layout
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, x: -10, scale: 0.98, filter: 'blur(4px)', transition: { duration: 0.2 } }}
                    key={log.id} 
                    onMouseDown={handleStart}
                    onMouseUp={handleEnd}
                    onMouseLeave={handleEnd}
                    onTouchStart={handleStart}
                    onTouchEnd={handleEnd}
                    onTouchCancel={handleEnd}
                    onTouchMove={handleEnd}
                    onClick={handleClick}
                    className={`transition-colors select-none ${
                      logTab === 'sent' ? 'cursor-pointer' : ''
                    } ${
                      isSelected 
                        ? 'bg-red-500/10 hover:bg-red-500/15 border-l-2 border-red-500' 
                        : 'hover:bg-neutral-800/50'
                    }`}
                  >
                    {logTab === 'sent' && selectionModeActive && (
                      <td className="p-4 text-center w-12 animate-fadeIn" onClick={(e) => e.stopPropagation()}>
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => {
                            if (isSelected) {
                              setSelectedLogIds(selectedLogIds.filter(id => id !== log.id));
                            } else {
                              setSelectedLogIds([...selectedLogIds, log.id]);
                            }
                          }}
                          className="w-4 h-4 rounded border-neutral-700 bg-neutral-800 text-red-500 focus:ring-red-500 focus:ring-offset-neutral-900 cursor-pointer"
                        />
                      </td>
                    )}
                    <td className="p-4 flex items-center gap-2 text-white font-medium max-w-[240px]">
                      <Mail className="w-4 h-4 text-neutral-500 shrink-0" />
                      <span className="truncate" title={log.recipient}>{log.recipient}</span>
                    </td>
                    <td className="p-4">
                      <span className="text-neutral-300 block truncate max-w-[240px] sm:max-w-xs md:max-w-md" title={log.subject}>
                        {log.subject}
                      </span>
                      {log.error && (
                        <span className="text-xs text-red-500 italic block mt-1 whitespace-normal break-words max-w-[320px]">
                          🚨 {log.error}
                        </span>
                      )}
                    </td>
                    <td className="p-4 text-xs truncate max-w-[150px]" title={log.campaignName || 'Manual'}>
                      {log.campaignName || 'Manual'}
                    </td>
                    <td className="p-4 text-neutral-500 text-xs whitespace-nowrap">
                      {new Date(log.timestamp).toLocaleString([], { dateStyle: 'short', timeStyle: 'short', hour12: true })}
                    </td>
                    <td className="p-4 text-right whitespace-nowrap">
                      <div className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-full text-[10px] font-black border tracking-wider shadow-sm transition-all duration-300 ${
                        log.status.toLowerCase() === 'success' 
                          ? 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20 ring-4 ring-emerald-500/5' 
                          : log.status.toLowerCase() === 'pending'
                          ? 'bg-amber-500/10 text-amber-500 border-amber-500/20 ring-4 ring-amber-500/5'
                          : 'bg-red-500/10 text-red-500 border-red-500/20 ring-4 ring-red-500/5'
                      }`}>
                        <div className={`w-3.5 h-3.5 rounded-full flex items-center justify-center text-white shrink-0 shadow-sm ${
                          log.status.toLowerCase() === 'success' 
                            ? 'bg-emerald-500' 
                            : log.status.toLowerCase() === 'pending'
                            ? 'bg-amber-500'
                            : 'bg-red-500'
                        }`}>
                           {log.status.toLowerCase() === 'success' ? (
                               <svg className="w-2 h-2" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round">
                                   <polyline points="20 6 9 17 4 12" />
                               </svg>
                           ) : log.status.toLowerCase() === 'pending' ? (
                               <Clock className="w-2.5 h-2.5" strokeWidth={5} />
                           ) : (
                               <svg className="w-2 h-2" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round">
                                   <path d="M18 6L6 18M6 6l12 12" />
                               </svg>
                           )}
                        </div>
                        <span className="uppercase">{log.status}</span>
                      </div>
                    </td>
                    {logTab === 'sent' && (
                      <td className="p-4 text-right w-16" onClick={(e) => e.stopPropagation()}>
                        <button
                          onClick={async () => {
                            if (onDeleteLogs) {
                              try {
                                await onDeleteLogs([log.id]);
                              } catch (err) {
                                addToast('Failed to delete log', 'error');
                              }
                            }
                          }}
                          className="p-1.5 text-neutral-500 hover:text-red-500 hover:bg-red-500/10 rounded-md transition-all cursor-pointer"
                          title="Delete this log"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    )}
                  </motion.tr>
                );
              })
            ) : (
              <tr key="empty-row">
                <td colSpan={logTab === 'sent' ? (selectionModeActive ? 7 : 6) : 5} className="text-center py-12 text-neutral-500">
                  No logs found matching criteria.
                </td>
              </tr>
            )}
            </AnimatePresence>
          </tbody>
        </table>
      </div>

      {totalPages > 1 && (
        <div className="px-6 py-4 bg-neutral-900 border border-neutral-800 rounded-xl flex flex-col sm:flex-row items-center justify-between gap-4" id="logs-pagination">
          <div className="text-xs text-neutral-400">
            Showing <span className="font-semibold text-white">{indexOfFirstItem + 1}</span> to{' '}
            <span className="font-semibold text-white">
              {Math.min(indexOfLastItem, filteredLogs.length)}
            </span>{' '}
            of <span className="font-semibold text-white">{filteredLogs.length}</span> logs
          </div>
          <div className="flex items-center gap-1.5 overflow-x-auto max-w-full">
            <button
              onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
              disabled={currentPage === 1}
              className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-neutral-800 border border-neutral-700 hover:bg-neutral-700 hover:text-white disabled:opacity-40 disabled:hover:bg-neutral-800 disabled:hover:text-neutral-400 transition-all flex items-center gap-1 text-neutral-300"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              <span>Prev</span>
            </button>
            {Array.from({ length: totalPages }, (_, i) => i + 1).map(page => {
              return (
                <button
                  key={page}
                  onClick={() => setCurrentPage(page)}
                  className={`w-8 h-8 rounded-lg text-xs font-semibold border transition-all ${
                    currentPage === page
                      ? 'bg-red-500/20 text-red-500 border-red-500/30'
                      : 'bg-neutral-800 text-neutral-400 border-neutral-700 hover:bg-neutral-700 hover:text-white'
                  }`}
                >
                  {page}
                </button>
              );
            })}
            <button
              onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
              disabled={currentPage === totalPages}
              className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-neutral-800 border border-neutral-700 hover:bg-neutral-700 hover:text-white disabled:opacity-40 disabled:hover:bg-neutral-800 disabled:hover:text-neutral-400 transition-all flex items-center gap-1 text-neutral-300"
            >
              <span>Next</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
