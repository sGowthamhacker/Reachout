const fs = require('fs');

let content = fs.readFileSync('src/components/Messages.tsx', 'utf8');

// Add smtpSettings to props
content = content.replace(
  'export default function Messages({ fetchWithAuth, logs = [] }: { fetchWithAuth?: (url: string, options?: RequestInit) => Promise<Response>, logs?: SendLog[] }) {',
  `export default function Messages({ fetchWithAuth, logs = [], smtpSettings }: { fetchWithAuth?: (url: string, options?: RequestInit) => Promise<Response>, logs?: SendLog[], smtpSettings?: any }) {`
);

// Add reply states
const stateVariables = `  const [activeTab, setActiveTab] = useState<'new' | 'read'>('new');
  const [replyText, setReplyText] = useState('');
  const [isGeneratingReply, setIsGeneratingReply] = useState(false);
  const [isSendingReply, setIsSendingReply] = useState(false);
  const [showReplyBox, setShowReplyBox] = useState(false);`;
content = content.replace(/  const \[activeTab, setActiveTab\] = useState\w*<.*?>\('new'\);/, stateVariables);

// Add icons to import
content = content.replace(
  "Trash2\n} from 'lucide-react';",
  "Trash2,\n  Sparkles,\n  Send as SendIcon,\n  Loader2\n} from 'lucide-react';"
);

// We need to add the functions handleGenerateAiReply and handleSendReply
const functionsStr = `
  const handleGenerateAiReply = async () => {
    if (!currentThread || !fetchWithAuth) return;
    setIsGeneratingReply(true);
    
    try {
      const threadHistory = currentThread.messages.map(m => \`\${m.type === 'outbound' ? 'Me' : 'Client'}: \${m.content}\`).join('\\n\\n');
      const prompt = \`Based on the following email thread, draft a professional and concise reply from me to the client.\\n\\nThread:\\n\${threadHistory}\\n\\nDraft the reply:\`;

      const response = await fetchWithAuth('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: [{ role: 'user', content: prompt }]
        })
      });

      const data = await response.json();
      if (response.ok && data.status === 'ok') {
        let generatedText = data.text;
        generatedText = generatedText.replace(/\`\`\`(?:\\w+)?\\s*\\n?([\\s\\S]*?)\`\`\`/, '$1').trim();
        setReplyText(generatedText);
      }
    } catch (e) {
      console.error('AI Reply error:', e);
    } finally {
      setIsGeneratingReply(false);
    }
  };

  const handleSendReply = async () => {
    if (!currentThread || !fetchWithAuth || !replyText.trim() || !smtpSettings) return;
    setIsSendingReply(true);
    try {
      const lastInbound = [...currentThread.messages].reverse().find(m => m.type === 'inbound');
      const subject = lastInbound?.subject ? (lastInbound.subject.toLowerCase().startsWith('re:') ? lastInbound.subject : \`Re: \${lastInbound.subject}\`) : 'Re: Outreach from our team';

      const payload = {
        to: currentThread.recipient,
        subject: subject,
        body: replyText,
        smtpPort: smtpSettings.port || 587,
        smtpHost: smtpSettings.host || 'smtp.gmail.com',
        smtpUser: smtpSettings.gmailAddress,
        smtpPass: smtpSettings.appPassword,
        senderName: smtpSettings.senderName || 'CampSec Admin'
      };

      const res = await fetchWithAuth('/api/send-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      
      const data = await res.json();
      if (data.success) {
        setReplyText('');
        setShowReplyBox(false);
        // Refresh messages to show the reply
        setTimeout(fetchMessages, 2000);
      } else {
        setError(data.error || 'Failed to send reply');
      }
    } catch (e) {
      setError(e.message || 'Failed to send reply');
    } finally {
      setIsSendingReply(false);
    }
  };
`;

content = content.replace('const filteredThreads = threads.filter(t => {', functionsStr + '\n  const filteredThreads = threads.filter(t => {');

// Update UI
content = content.replace(
  /<button className="px-3 md:px-4 py-2 bg-red-600 hover:bg-red-500 text-white rounded-xl text-\[10px\] md:text-xs font-black transition-all">[\s\S]*?REPLY NOW[\s\S]*?<\/button>/,
  `<button 
    onClick={() => setShowReplyBox(prev => !prev)}
    className="px-3 md:px-4 py-2 bg-red-600 hover:bg-red-500 text-white rounded-xl text-[10px] md:text-xs font-black transition-all">
    {showReplyBox ? 'CANCEL REPLY' : 'REPLY NOW'}
  </button>`
);

const replyBoxUI = `
              {/* Reply Box */}
              <AnimatePresence>
                {showReplyBox && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    className="border-t border-neutral-900 bg-neutral-950 p-4 shrink-0 overflow-hidden"
                  >
                    <div className="bg-neutral-900 border border-neutral-800 rounded-2xl p-4 flex flex-col gap-4">
                      <div className="flex items-center justify-between">
                        <h4 className="text-sm font-bold text-white flex items-center gap-2">
                          <SendIcon className="w-4 h-4 text-neutral-400" /> Reply to {currentThread.recipient}
                        </h4>
                        <button
                          onClick={handleGenerateAiReply}
                          disabled={isGeneratingReply}
                          className="flex items-center gap-1.5 px-3 py-1.5 bg-neutral-800 hover:bg-neutral-700 text-white rounded-lg text-xs font-bold transition-all disabled:opacity-50"
                        >
                          {isGeneratingReply ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5 text-blue-400" />}
                          AI DRAFT
                        </button>
                      </div>
                      <textarea
                        value={replyText}
                        onChange={(e) => setReplyText(e.target.value)}
                        placeholder="Type your reply here..."
                        className="w-full h-32 bg-neutral-950 border border-neutral-800 rounded-xl p-3 text-sm text-white focus:outline-none focus:border-red-500/50 resize-none custom-scrollbar"
                      />
                      <div className="flex justify-between items-center">
                        {!smtpSettings ? (
                          <p className="text-xs text-red-400">Please configure SMTP settings first.</p>
                        ) : (
                          <p className="text-xs text-neutral-500">Sending from {smtpSettings.gmailAddress}</p>
                        )}
                        <button
                          onClick={handleSendReply}
                          disabled={isSendingReply || !replyText.trim() || !smtpSettings}
                          className="flex items-center gap-2 px-6 py-2 bg-red-600 hover:bg-red-500 disabled:bg-red-600/50 text-white rounded-xl text-xs font-black transition-all disabled:opacity-50"
                        >
                          {isSendingReply ? <Loader2 className="w-4 h-4 animate-spin" /> : <SendIcon className="w-4 h-4" />}
                          SEND REPLY
                        </button>
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
`;

content = content.replace(
  /              <\/div>\n            <\/motion\.div>/,
  `              </div>\n${replyBoxUI}`
);

fs.writeFileSync('src/components/Messages.tsx', content);
