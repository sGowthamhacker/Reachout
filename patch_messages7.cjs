const fs = require('fs');
let content = fs.readFileSync('src/components/Messages.tsx', 'utf8');

// Replace the timeline block
const oldTimelineRegex = /\{\/\* Timeline \*\/\}\s*\<div className="flex-grow overflow-y-auto p-4 md:p-8 space-y-8 md:space-y-12 custom-scrollbar"\>[\s\S]*?\{\/\* Reply Box \*\/\}/;

const newTimeline = `{/* Timeline */}
              <div className="flex-grow overflow-y-auto p-4 md:p-8 space-y-6 custom-scrollbar">
                {currentThread.messages.map((msg, idx) => {
                  const isReply = msg.id.includes('reply-');
                  const isOutbound = msg.type === 'outbound';
                  return (
                    <div key={msg.id} className={\`flex flex-col \${isOutbound ? 'items-end' : 'items-start'} w-full\`}>
                      <div className={\`flex items-center gap-2 mb-2 \${isOutbound ? 'flex-row-reverse' : 'flex-row'}\`}>
                        <div className={\`\${
                          isOutbound ? 'bg-blue-500/10 text-blue-500' : 'bg-green-500/10 text-green-500'
                        } p-1.5 rounded-full\`}>
                          {isOutbound ? <Send className="w-3 h-3" /> : <MessageSquare className="w-3 h-3" />}
                        </div>
                        <span className="text-[10px] uppercase font-black tracking-widest text-neutral-500">
                          {isOutbound ? (isReply ? 'You Replied' : 'Outreach Sent') : 'Client Replied'}
                        </span>
                        <span className="text-[10px] font-mono text-neutral-600">
                          {new Date(msg.timestamp).toLocaleString([], { dateStyle: 'short', timeStyle: 'short', hour12: true })}
                        </span>
                      </div>
                      
                      <div className={\`\${
                        isOutbound 
                          ? (isReply ? 'bg-blue-600 text-white rounded-2xl rounded-tr-sm shadow-md' : 'bg-neutral-900/50 border border-neutral-800 text-neutral-400 rounded-2xl rounded-tr-sm')
                          : 'bg-neutral-800 text-white rounded-2xl rounded-tl-sm shadow-md'
                      } p-4 md:p-5 max-w-[85%] break-words\`}>
                        {msg.subject && (
                          <h4 className={\`text-[11px] font-bold mb-2 truncate \${isOutbound ? (isReply ? 'text-blue-200' : 'text-neutral-600') : 'text-neutral-400'}\`}>
                            Subject: {msg.subject}
                          </h4>
                        )}
                        <p className="text-[12px] md:text-sm leading-relaxed whitespace-pre-wrap">
                          {msg.content}
                        </p>
                        
                        {!isOutbound && (
                          <div className="mt-3 pt-3 border-t border-black/10 flex items-center justify-between">
                            <div className="flex items-center gap-1.5">
                              <CheckCheck className="w-3 h-3 text-green-400" />
                              <span className="text-[9px] text-green-400 uppercase font-black truncate">Captured via IMAP</span>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
              {/* Reply Box */}`;

content = content.replace(oldTimelineRegex, newTimeline);
fs.writeFileSync('src/components/Messages.tsx', content);
