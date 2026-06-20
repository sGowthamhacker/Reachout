import React from 'react';
import { ValidationLog, SendLog } from '../types';
import { Trash2, CheckCircle2, XCircle, Clock, ShieldCheck, Send } from 'lucide-react';

interface ValidationLogsProps {
  logs: ValidationLog[];
  sendLogs?: SendLog[];
  onClearValidLogs: () => void;
  onClearInvalidLogs: () => void;
  onClearSendLogs: () => void;
}

export default function ValidationLogs({ logs, sendLogs = [], onClearValidLogs, onClearInvalidLogs, onClearSendLogs }: ValidationLogsProps) {
  const validLogs = logs.filter(log => log.isValid);
  const invalidLogs = logs.filter(log => !log.isValid);

  const totalValid = validLogs.length;
  const totalInvalid = invalidLogs.length;
  const totalSent = sendLogs.length;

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
          <div className="bg-[#111111] border border-neutral-800 p-5 md:p-6 rounded-2xl shadow-xl flex items-center gap-4">
            <div className="w-12 h-12 rounded-full bg-blue-500/10 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-6 h-6 text-blue-500" />
            </div>
            <div>
              <p className="text-xs text-neutral-500 uppercase tracking-widest font-bold">Total Scans</p>
              <p className="text-2xl md:text-3xl font-black text-white leading-none mt-1">{logs.length}</p>
            </div>
          </div>
          
          <div className="bg-[#111111] border border-emerald-900/30 p-5 md:p-6 rounded-2xl shadow-xl flex items-center gap-4">
            <div className="w-12 h-12 rounded-full bg-emerald-500/10 flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-6 h-6 text-emerald-500" />
            </div>
            <div>
              <p className="text-xs text-emerald-500/70 uppercase tracking-widest font-bold">Valid Pathways</p>
              <p className="text-2xl md:text-3xl font-black text-emerald-500 leading-none mt-1">{totalValid}</p>
            </div>
          </div>

          <div className="bg-[#111111] border border-red-900/30 p-5 md:p-6 rounded-2xl shadow-xl flex items-center gap-4">
            <div className="w-12 h-12 rounded-full bg-red-500/10 flex items-center justify-center shrink-0">
              <XCircle className="w-6 h-6 text-red-500" />
            </div>
            <div>
              <p className="text-xs text-red-500/70 uppercase tracking-widest font-bold">Invalid Routes</p>
              <p className="text-2xl md:text-3xl font-black text-red-500 leading-none mt-1">{totalInvalid}</p>
            </div>
          </div>

          <div className="bg-[#111111] border border-violet-900/30 p-5 md:p-6 rounded-2xl shadow-xl flex items-center gap-4">
            <div className="w-12 h-12 rounded-full bg-violet-500/10 flex items-center justify-center shrink-0">
              <Send className="w-6 h-6 text-violet-500" />
            </div>
            <div>
              <p className="text-xs text-violet-500/70 uppercase tracking-widest font-bold">Total Sent</p>
              <p className="text-2xl md:text-3xl font-black text-violet-500 leading-none mt-1">{totalSent}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content Area (Separated Lists) */}
      <div className="px-6 md:px-8 pb-8 flex-1 grid grid-cols-1 lg:grid-cols-3 gap-6 md:gap-8 max-w-full">
        
        {/* Valid Emails List */}
        <div className="flex flex-col min-h-[400px] max-w-full overflow-hidden">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-bold text-white flex items-center gap-2 uppercase tracking-widest">
              <CheckCircle2 className="w-4 h-4 text-emerald-500" />
              Verified Addresses
            </h3>
            {validLogs.length > 0 && (
              <button
                onClick={onClearValidLogs}
                className="text-xs text-red-500 hover:text-red-400 font-bold uppercase tracking-widest transition-colors flex items-center gap-1.5"
                title="Clear Verified"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Clear
              </button>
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
                      <th className="p-3 text-[9px] uppercase font-black tracking-widest text-neutral-500 w-[60%]">Email</th>
                      <th className="p-3 text-[9px] uppercase font-black tracking-widest text-neutral-500 text-right w-[40%]">Time</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-800/50">
                    {validLogs.map((log) => (
                      <tr key={log.id} className="hover:bg-white/[0.02] transition-colors group">
                        <td className="p-3">
                          <span 
                            className="text-xs font-medium text-white truncate block max-w-full" 
                            title={log.email}
                          >
                            {log.email}
                          </span>
                          {log.provider && (
                            <span className="text-[9px] text-emerald-500/70 inline-block mt-0.5" title="Validation Provider">
                              Via: {log.provider}
                            </span>
                          )}
                        </td>
                        <td className="p-3 text-right">
                          <span className="text-[10px] text-neutral-500 font-mono">
                            {new Date(log.timestamp).toLocaleTimeString([], { hour12: true })}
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

        {/* Invalid Emails List */}
        <div className="flex flex-col min-h-[400px] max-w-full overflow-hidden">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-bold text-white flex items-center gap-2 uppercase tracking-widest">
              <XCircle className="w-4 h-4 text-red-500" />
              Failed Addresses
            </h3>
            {invalidLogs.length > 0 && (
              <button
                onClick={onClearInvalidLogs}
                className="text-xs text-red-500 hover:text-red-400 font-bold uppercase tracking-widest transition-colors flex items-center gap-1.5"
                title="Clear Failed"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Clear
              </button>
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
                      <th className="p-3 text-[9px] uppercase font-black tracking-widest text-neutral-500 w-[45%]">Email</th>
                      <th className="p-3 text-[9px] uppercase font-black tracking-widest text-neutral-500 w-[30%]">Reason</th>
                      <th className="p-3 text-[9px] uppercase font-black tracking-widest text-neutral-500 text-right w-[25%]">Time</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-800/50">
                    {invalidLogs.map((log) => (
                      <tr key={log.id} className="hover:bg-white/[0.02] transition-colors group">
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
                        <td className="p-3 leading-none whitespace-nowrap overflow-hidden">
                          <span className="text-[10px] text-red-400 line-clamp-1 truncate block max-w-full" title={log.error || log.details}>
                            {log.error || log.details || 'Bad route'}
                          </span>
                        </td>
                        <td className="p-3 text-right">
                          <span className="text-[10px] text-neutral-500 font-mono">
                            {new Date(log.timestamp).toLocaleTimeString([], { hour12: true })}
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

        {/* Sent Emails List */}
        <div className="flex flex-col min-h-[400px] max-w-full overflow-hidden">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-bold text-white flex items-center gap-2 uppercase tracking-widest">
              <Send className="w-4 h-4 text-violet-500" />
              Sent Requests
            </h3>
            {sendLogs && sendLogs.length > 0 && (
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
            {sendLogs?.length === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-center p-8 text-neutral-500">
                 <Clock className="w-8 h-8 text-neutral-700 mb-3" />
                 <p className="text-xs font-mono">NO SENT RECORDS</p>
              </div>
            ) : (
              <div className="overflow-x-auto overflow-y-auto flex-1 max-h-[500px] w-full custom-scrollbar">
                <table className="w-full text-left table-fixed min-w-[320px]">
                  <thead className="sticky top-0 bg-[#0a0a0a]/90 backdrop-blur border-b border-neutral-800 z-10">
                    <tr>
                      <th className="p-3 text-[9px] uppercase font-black tracking-widest text-neutral-500 w-[50%]">Email</th>
                      <th className="p-3 text-[9px] uppercase font-black tracking-widest text-neutral-500 w-[25%]">Status</th>
                      <th className="p-3 text-[9px] uppercase font-black tracking-widest text-neutral-500 text-right w-[25%]">Time</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-800/50">
                    {sendLogs?.map((log) => (
                      <tr key={log.id} className="hover:bg-white/[0.02] transition-colors group">
                        <td className="p-3">
                          <span 
                            className="text-xs font-medium text-white truncate block max-w-full" 
                            title={log.recipient}
                          >
                            {log.recipient}
                          </span>
                        </td>
                        <td className="p-3">
                          <div className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[9px] font-black border tracking-wider shadow-sm transition-all duration-300 truncate max-w-full ${
                            log.status.toLowerCase() === 'success' 
                              ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' 
                              : 'bg-red-500/10 text-red-400 border-red-500/20'
                          }`}>
                            {log.status.toUpperCase()}
                          </div>
                        </td>
                        <td className="p-3 text-right">
                          <span className="text-[10px] text-neutral-500 font-mono">
                            {new Date(log.timestamp).toLocaleTimeString([], { hour12: true })}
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
