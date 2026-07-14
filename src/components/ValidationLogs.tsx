import React, { useState } from 'react';
import { ValidationLog, SendLog } from '../types';
import { Trash2, CheckCircle2, XCircle, Clock, ShieldCheck, Send, ChevronDown, ChevronUp } from 'lucide-react';

interface ValidationLogsProps {
  logs: ValidationLog[];
  sendLogs?: SendLog[];
  onClearValidLogs: () => void;
  onClearInvalidLogs: () => void;
  onClearSendLogs: () => void;
  onDeleteValidationLogs?: (ids: string[]) => Promise<void>;
}

export default function ValidationLogs({ 
  logs, 
  sendLogs = [], 
  onClearValidLogs, 
  onClearInvalidLogs, 
  onClearSendLogs,
  onDeleteValidationLogs
}: ValidationLogsProps) {
  const [validationSortOrder, setValidationSortOrder] = useState<'desc' | 'asc'>('desc');
  const [sendSortOrder, setSendSortOrder] = useState<'desc' | 'asc'>('desc');
  const [selectedValidIds, setSelectedValidIds] = useState<string[]>([]);
  const [selectedInvalidIds, setSelectedInvalidIds] = useState<string[]>([]);

  // Sort logs by timestamp based on order state
  const sortedLogs = [...logs].sort((a, b) => {
    const timeA = new Date(a.timestamp).getTime();
    const timeB = new Date(b.timestamp).getTime();
    return validationSortOrder === 'desc' ? timeB - timeA : timeA - timeB;
  });
  
  const sortedSendLogs = [...sendLogs].sort((a, b) => {
    const timeA = new Date(a.timestamp).getTime();
    const timeB = new Date(b.timestamp).getTime();
    return sendSortOrder === 'desc' ? timeB - timeA : timeA - timeB;
  });

  const validLogs = sortedLogs.filter(log => log.isValid === true || (log.isValid as any) === 'true');
  const invalidLogs = sortedLogs.filter(log => log.isValid === false || (log.isValid as any) === 'false' || !log.isValid);

  const totalValid = validLogs.length;
  const totalInvalid = invalidLogs.length;
  const totalSent = sortedSendLogs.length;

  return (
    <div className="flex flex-col h-full bg-[#0a0a0a] overflow-y-auto">
      {/* Header Summary Cards */}
      <div className="p-6 md:p-8 shrink-0">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-6 mb-8">
          <div>
            <h2 className="text-xl sm:text-2xl font-bold text-white">Validation Dashboard</h2>
            <p className="text-xs sm:text-sm text-neutral-400 mt-1">Real-time MX diagnostics and sending activity status.</p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 md:gap-6">
          <div className="bg-[#111111] border border-blue-900/30 p-5 md:p-6 rounded-2xl shadow-xl flex items-center gap-4 hover:border-blue-800/40 transition duration-200">
            <div className="w-12 h-12 rounded-full bg-blue-500/10 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-6 h-6 text-blue-400" />
            </div>
            <div>
              <p className="text-xs text-neutral-400 uppercase tracking-widest font-bold">Total Scans</p>
              <p className="text-2xl md:text-3xl font-black text-white leading-none mt-1">{logs.length}</p>
            </div>
          </div>
          
          <div className="bg-[#111111] border border-emerald-900/30 p-5 md:p-6 rounded-2xl shadow-xl flex items-center gap-4 hover:border-emerald-800/40 transition duration-200">
            <div className="w-12 h-12 rounded-full bg-emerald-500/10 flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-6 h-6 text-emerald-400" />
            </div>
            <div>
              <p className="text-xs text-emerald-400/80 uppercase tracking-widest font-bold">Valid Pathways</p>
              <p className="text-2xl md:text-3xl font-black text-emerald-400 leading-none mt-1">{totalValid}</p>
            </div>
          </div>

          <div className="bg-[#111111] border border-red-900/30 p-5 md:p-6 rounded-2xl shadow-xl flex items-center gap-4 hover:border-red-800/40 transition duration-200">
            <div className="w-12 h-12 rounded-full bg-red-500/10 flex items-center justify-center shrink-0">
              <XCircle className="w-6 h-6 text-red-400" />
            </div>
            <div>
              <p className="text-xs text-red-400/80 uppercase tracking-widest font-bold">Invalid Routes</p>
              <p className="text-2xl md:text-3xl font-black text-red-400 leading-none mt-1">{totalInvalid}</p>
            </div>
          </div>

          <div className="bg-[#111111] border border-violet-900/30 p-5 md:p-6 rounded-2xl shadow-xl flex items-center gap-4 hover:border-violet-800/40 transition duration-200">
            <div className="w-12 h-12 rounded-full bg-violet-500/10 flex items-center justify-center shrink-0">
              <Send className="w-6 h-6 text-violet-400" />
            </div>
            <div>
              <p className="text-xs text-violet-400/80 uppercase tracking-widest font-bold">Total Sent</p>
              <p className="text-2xl md:text-3xl font-black text-violet-400 leading-none mt-1">{totalSent}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content Area (Separated Lists) */}
      <div className="px-6 md:px-8 pb-8 flex-1 grid grid-cols-1 lg:grid-cols-3 gap-6 md:gap-8 max-w-full">
        
        {/* Valid Emails List */}
        <div className="flex flex-col min-h-[400px] max-w-full overflow-hidden">
          <div className="flex items-center justify-between mb-4 h-8">
            <h3 className="text-sm font-bold text-white flex items-center gap-2 uppercase tracking-widest">
              <CheckCircle2 className="w-4 h-4 text-emerald-500" />
              Verified Addresses
            </h3>
            {selectedValidIds.length > 0 ? (
              <button
                onClick={async () => {
                  if (onDeleteValidationLogs) {
                    await onDeleteValidationLogs(selectedValidIds);
                    setSelectedValidIds([]);
                  }
                }}
                className="text-xs text-red-500 hover:text-red-400 font-bold uppercase tracking-widest transition-colors flex items-center gap-1.5 cursor-pointer"
                title="Delete Selected"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Delete Selected ({selectedValidIds.length})
              </button>
            ) : (
              validLogs.length > 0 && (
                <button
                  onClick={onClearValidLogs}
                  className="text-xs text-red-500 hover:text-red-400 font-bold uppercase tracking-widest transition-colors flex items-center gap-1.5 cursor-pointer"
                  title="Clear Verified"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Clear All
                </button>
              )
            )}
          </div>
          <div className="bg-[#111111] border border-neutral-800 rounded-2xl shadow-2xl flex-1 flex flex-col overflow-hidden max-w-full">
            {validLogs.length === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-center p-8 text-neutral-500">
                 <Clock className="w-8 h-8 text-neutral-700 mb-3" />
                 <p className="text-xs font-mono">NO VALID RECORDS</p>
              </div>
            ) : (
              <div className="overflow-x-auto overflow-y-auto flex-1 max-h-[500px] w-full custom-scrollbar">
                <table className="w-full text-left table-fixed min-w-[300px]">
                  <thead className="sticky top-0 bg-[#0a0a0a]/90 backdrop-blur border-b border-neutral-800 z-10">
                    <tr>
                      {onDeleteValidationLogs && (
                        <th className="p-3 w-10 text-center">
                          <input
                            type="checkbox"
                            checked={validLogs.length > 0 && selectedValidIds.length === validLogs.length}
                            onChange={(e) => {
                              if (e.target.checked) {
                                setSelectedValidIds(validLogs.map(l => l.id));
                              } else {
                                setSelectedValidIds([]);
                              }
                            }}
                            className="w-3.5 h-3.5 rounded border-neutral-700 bg-neutral-800 text-red-500 focus:ring-red-500 focus:ring-offset-neutral-900 cursor-pointer"
                          />
                        </th>
                      )}
                      <th className="p-3 text-[9px] uppercase font-black tracking-widest text-neutral-500 w-[45%]">Email</th>
                      <th className="p-3 text-[9px] uppercase font-black tracking-widest text-neutral-500 w-[30%]">Details</th>
                      <th className="p-3 text-[9px] uppercase font-black tracking-widest text-neutral-500 text-right w-[25%]">
                        <button
                          onClick={() => setValidationSortOrder(prev => prev === 'desc' ? 'asc' : 'desc')}
                          className="inline-flex items-center gap-1 hover:text-white transition-colors uppercase font-black tracking-widest text-[9px] cursor-pointer focus:outline-none ml-auto"
                          title={`Sorted ${validationSortOrder === 'desc' ? 'Newest first' : 'Oldest first'}. Click to toggle.`}
                        >
                          <span>Time</span>
                          {validationSortOrder === 'desc' ? (
                            <ChevronDown className="w-3 h-3 text-red-500 shrink-0" />
                          ) : (
                            <ChevronUp className="w-3 h-3 text-red-500 shrink-0" />
                          )}
                        </button>
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-800/50">
                    {validLogs.map((log) => {
                      const isSelected = selectedValidIds.includes(log.id);
                      return (
                        <tr 
                          key={log.id} 
                          onClick={() => {
                            if (onDeleteValidationLogs) {
                              setSelectedValidIds(prev => {
                                if (prev.includes(log.id)) {
                                  return prev.filter(id => id !== log.id);
                                } else {
                                  return [...prev, log.id];
                                }
                              });
                            }
                          }}
                          className={`hover:bg-white/[0.02] transition-colors group cursor-pointer ${isSelected ? 'bg-red-500/5' : ''}`}
                        >
                          {onDeleteValidationLogs && (
                            <td className="p-3 text-center w-10" onClick={(e) => e.stopPropagation()}>
                              <input
                                type="checkbox"
                                checked={isSelected}
                                onChange={() => {
                                  setSelectedValidIds(prev => {
                                    if (prev.includes(log.id)) {
                                      return prev.filter(id => id !== log.id);
                                    } else {
                                      return [...prev, log.id];
                                    }
                                  });
                                }}
                                className="w-3.5 h-3.5 rounded border-neutral-700 bg-neutral-800 text-red-500 focus:ring-red-500 focus:ring-offset-neutral-900 cursor-pointer"
                              />
                            </td>
                          )}
                          <td className="p-3 whitespace-nowrap overflow-hidden">
                            <span 
                              className="text-xs font-medium text-white truncate block max-w-full" 
                              title={log.email}
                            >
                              {log.email}
                            </span>
                            {log.provider && (
                              <span className="text-[9px] text-emerald-500/70 inline-block mt-0.5 truncate max-w-full" title="Validation Provider">
                                Via: {log.provider}
                              </span>
                            )}
                          </td>
                          <td className="p-3">
                            <span className="text-[10px] text-emerald-500/80 block break-words whitespace-normal" title={log.details}>
                              {log.details || 'Server verified'}
                            </span>
                          </td>
                          <td className="p-3 text-right">
                            <div className="flex items-center justify-end gap-2">
                              <span className="text-[10px] text-neutral-500 font-mono">
                                {new Date(log.timestamp).toLocaleString([], { dateStyle: 'short', timeStyle: 'short', hour12: true })}
                              </span>
                              {onDeleteValidationLogs && (
                                <button
                                  onClick={async (e) => {
                                    e.stopPropagation();
                                    if (confirm('Delete this validation log?')) {
                                      await onDeleteValidationLogs([log.id]);
                                      setSelectedValidIds(prev => prev.filter(id => id !== log.id));
                                    }
                                  }}
                                  className="opacity-0 group-hover:opacity-100 p-1 text-neutral-500 hover:text-red-500 rounded hover:bg-red-500/10 transition-all cursor-pointer"
                                  title="Delete log"
                                >
                                  <Trash2 className="w-3 h-3" />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        {/* Invalid Emails List */}
        <div className="flex flex-col min-h-[400px] max-w-full overflow-hidden">
          <div className="flex items-center justify-between mb-4 h-8">
            <h3 className="text-sm font-bold text-white flex items-center gap-2 uppercase tracking-widest">
              <XCircle className="w-4 h-4 text-red-500" />
              Failed Addresses
            </h3>
            {selectedInvalidIds.length > 0 ? (
              <button
                onClick={async () => {
                  if (onDeleteValidationLogs) {
                    await onDeleteValidationLogs(selectedInvalidIds);
                    setSelectedInvalidIds([]);
                  }
                }}
                className="text-xs text-red-500 hover:text-red-400 font-bold uppercase tracking-widest transition-colors flex items-center gap-1.5 cursor-pointer"
                title="Delete Selected"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Delete Selected ({selectedInvalidIds.length})
              </button>
            ) : (
              invalidLogs.length > 0 && (
                <button
                  onClick={onClearInvalidLogs}
                  className="text-xs text-red-500 hover:text-red-400 font-bold uppercase tracking-widest transition-colors flex items-center gap-1.5 cursor-pointer"
                  title="Clear Failed"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Clear All
                </button>
              )
            )}
          </div>
          <div className="bg-[#111111] border border-neutral-800 rounded-2xl shadow-2xl flex-1 flex flex-col overflow-hidden max-w-full">
            {invalidLogs.length === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-center p-8 text-neutral-500">
                 <Clock className="w-8 h-8 text-neutral-700 mb-3" />
                 <p className="text-xs font-mono">NO INVALID RECORDS</p>
              </div>
            ) : (
              <div className="overflow-x-auto overflow-y-auto flex-1 max-h-[500px] w-full custom-scrollbar">
                <table className="w-full text-left table-fixed min-w-[350px]">
                  <thead className="sticky top-0 bg-[#0a0a0a]/90 backdrop-blur border-b border-neutral-800 z-10">
                    <tr>
                      {onDeleteValidationLogs && (
                        <th className="p-3 w-10 text-center">
                          <input
                            type="checkbox"
                            checked={invalidLogs.length > 0 && selectedInvalidIds.length === invalidLogs.length}
                            onChange={(e) => {
                              if (e.target.checked) {
                                setSelectedInvalidIds(invalidLogs.map(l => l.id));
                              } else {
                                setSelectedInvalidIds([]);
                              }
                            }}
                            className="w-3.5 h-3.5 rounded border-neutral-700 bg-neutral-800 text-red-500 focus:ring-red-500 focus:ring-offset-neutral-900 cursor-pointer"
                          />
                        </th>
                      )}
                      <th className="p-3 text-[9px] uppercase font-black tracking-widest text-neutral-500 w-[45%]">Email</th>
                      <th className="p-3 text-[9px] uppercase font-black tracking-widest text-neutral-500 w-[30%]">Reason</th>
                      <th className="p-3 text-[9px] uppercase font-black tracking-widest text-neutral-500 text-right w-[25%]">
                        <button
                          onClick={() => setValidationSortOrder(prev => prev === 'desc' ? 'asc' : 'desc')}
                          className="inline-flex items-center gap-1 hover:text-white transition-colors uppercase font-black tracking-widest text-[9px] cursor-pointer focus:outline-none ml-auto"
                          title={`Sorted ${validationSortOrder === 'desc' ? 'Newest first' : 'Oldest first'}. Click to toggle.`}
                        >
                          <span>Time</span>
                          {validationSortOrder === 'desc' ? (
                            <ChevronDown className="w-3 h-3 text-red-500 shrink-0" />
                          ) : (
                            <ChevronUp className="w-3 h-3 text-red-500 shrink-0" />
                          )}
                        </button>
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-800/50">
                    {invalidLogs.map((log) => {
                      const isSelected = selectedInvalidIds.includes(log.id);
                      return (
                        <tr 
                          key={log.id} 
                          onClick={() => {
                            if (onDeleteValidationLogs) {
                              setSelectedInvalidIds(prev => {
                                if (prev.includes(log.id)) {
                                  return prev.filter(id => id !== log.id);
                                } else {
                                  return [...prev, log.id];
                                }
                              });
                            }
                          }}
                          className={`hover:bg-white/[0.02] transition-colors group cursor-pointer ${isSelected ? 'bg-red-500/5' : ''}`}
                        >
                          {onDeleteValidationLogs && (
                            <td className="p-3 text-center w-10" onClick={(e) => e.stopPropagation()}>
                              <input
                                type="checkbox"
                                checked={isSelected}
                                onChange={() => {
                                  setSelectedInvalidIds(prev => {
                                    if (prev.includes(log.id)) {
                                      return prev.filter(id => id !== log.id);
                                    } else {
                                      return [...prev, log.id];
                                    }
                                  });
                                }}
                                className="w-3.5 h-3.5 rounded border-neutral-700 bg-neutral-800 text-red-500 focus:ring-red-500 focus:ring-offset-neutral-900 cursor-pointer"
                              />
                            </td>
                          )}
                          <td className="p-3 whitespace-nowrap overflow-hidden">
                            <span 
                              className="text-xs font-medium text-white truncate block max-w-full" 
                              title={log.email}
                            >
                              {log.email}
                            </span>
                            {log.provider && (
                              <span className="text-[9px] text-red-400/80 inline-block mt-0.5 truncate max-w-full" title="Validation Provider">
                                Via: {log.provider}
                              </span>
                            )}
                          </td>
                          <td className="p-3">
                            <span className="text-[10px] text-red-400 block break-words whitespace-normal" title={log.error || log.details}>
                              {log.error || log.details || 'Bad route'}
                            </span>
                          </td>
                          <td className="p-3 text-right">
                            <div className="flex items-center justify-end gap-2">
                              <span className="text-[10px] text-neutral-500 font-mono">
                                {new Date(log.timestamp).toLocaleString([], { dateStyle: 'short', timeStyle: 'short', hour12: true })}
                              </span>
                              {onDeleteValidationLogs && (
                                <button
                                  onClick={async (e) => {
                                    e.stopPropagation();
                                    if (confirm('Delete this validation log?')) {
                                      await onDeleteValidationLogs([log.id]);
                                      setSelectedInvalidIds(prev => prev.filter(id => id !== log.id));
                                    }
                                  }}
                                  className="opacity-0 group-hover:opacity-100 p-1 text-neutral-500 hover:text-red-500 rounded hover:bg-red-500/10 transition-all cursor-pointer"
                                  title="Delete log"
                                >
                                  <Trash2 className="w-3 h-3" />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        {/* Sent Emails List */}
        <div className="flex flex-col min-h-[400px] max-w-full overflow-hidden">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-bold text-white flex items-center gap-2 uppercase tracking-widest">
              <Send className="w-4 h-4 text-violet-400" />
              Sent Requests
            </h3>
            {sortedSendLogs && sortedSendLogs.length > 0 && (
              <button
                onClick={onClearSendLogs}
                className="text-xs text-red-500 hover:text-red-400 font-bold uppercase tracking-widest transition-colors flex items-center gap-1.5"
                title="Clear Sent"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Clear
              </button>
            )}
          </div>
          <div className="bg-[#111111] border border-neutral-800 rounded-2xl shadow-2xl flex-1 flex flex-col overflow-hidden max-w-full">
            {sortedSendLogs?.length === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-center p-8 text-neutral-500">
                 <Clock className="w-8 h-8 text-neutral-700 mb-3" />
                 <p className="text-xs font-mono">NO SENT RECORDS</p>
              </div>
            ) : (
              <div className="overflow-x-auto overflow-y-auto flex-1 max-h-[500px] w-full custom-scrollbar">
                <table className="w-full text-left table-fixed min-w-[320px]">
                  <thead className="sticky top-0 bg-[#0a0a0a]/90 backdrop-blur border-b border-neutral-800 z-10">
                    <tr>
                      <th className="p-3 text-[9px] uppercase font-black tracking-widest text-neutral-500 w-[40%]">Email</th>
                      <th className="p-3 text-[9px] uppercase font-black tracking-widest text-neutral-500 w-[20%]">Status</th>
                      <th className="p-3 text-[9px] uppercase font-black tracking-widest text-neutral-500 w-[20%]">Details</th>
                      <th className="p-3 text-[9px] uppercase font-black tracking-widest text-neutral-500 text-right w-[20%]">
                        <button
                          onClick={() => setSendSortOrder(prev => prev === 'desc' ? 'asc' : 'desc')}
                          className="inline-flex items-center gap-1 hover:text-white transition-colors uppercase font-black tracking-widest text-[9px] cursor-pointer focus:outline-none ml-auto"
                          title={`Sorted ${sendSortOrder === 'desc' ? 'Newest first' : 'Oldest first'}. Click to toggle.`}
                        >
                          <span>Time</span>
                          {sendSortOrder === 'desc' ? (
                            <ChevronDown className="w-3 h-3 text-red-500 shrink-0" />
                          ) : (
                            <ChevronUp className="w-3 h-3 text-red-500 shrink-0" />
                          )}
                        </button>
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-800/50">
                    {sortedSendLogs?.map((log) => (
                      <tr key={log.id} className="hover:bg-white/[0.02] transition-colors group">
                        <td className="p-3 whitespace-nowrap overflow-hidden">
                          <span 
                            className="text-xs font-medium text-white truncate block max-w-full" 
                            title={log.recipient}
                          >
                            {log.recipient}
                          </span>
                        </td>
                        <td className="p-3">
                          <div className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[9px] font-black border tracking-wider shadow-sm transition-all duration-300 truncate max-w-full ${
                            (log.status || '').toLowerCase() === 'success' 
                              ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' 
                              : 'bg-red-500/10 text-red-400 border-red-500/20'
                          }`}>
                            {(log.status || 'FAILED').toUpperCase()}
                          </div>
                        </td>
                        <td className="p-3">
                          <span className="text-[10px] text-neutral-400 block break-words whitespace-normal" title={log.error || log.subject}>
                            {log.error || log.subject || 'N/A'}
                          </span>
                        </td>
                        <td className="p-3 text-right">
                          <span className="text-[10px] text-neutral-500 font-mono">
                            {new Date(log.timestamp).toLocaleString([], { dateStyle: 'short', timeStyle: 'short', hour12: true })}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

      </div>
    </div>
  );
}
