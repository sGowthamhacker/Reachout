const fs = require('fs');
let content = fs.readFileSync('src/components/Messages.tsx', 'utf8');

// 1. Add imapData state
content = content.replace(
  "const [threads, setThreads] = useState<Thread[]>([]);",
  "const [threads, setThreads] = useState<Thread[]>([]);\n  const [imapData, setImapData] = useState<any[]>([]);"
);

// 2. Refactor fetchMessages
const oldFetchRegex = /const fetchMessages = async \(\) =\> \{[\s\S]*?finally \{\s*setLoading\(false\);\s*\}\s*\};\s*useEffect\(\(\) \=\> \{\s*fetchMessages\(\);\s*\/\/ Auto-refresh every 60 seconds\s*const interval = setInterval\(fetchMessages, 60000\);\s*return \(\) \=\> clearInterval\(interval\);\s*\}, \[logs\.length\]\);/g;

const newFetch = `const fetchMessages = async () => {
    if (!fetchWithAuth) return;
    if (threads.length === 0) setLoading(true);
    setError(null);
    try {
      const res = await fetchWithAuth('/api/messages/poll');
      const data = await res.json();
      if (data.status === 'ok') {
        setImapData(data.threads || []);
      } else {
        setError(data.error);
      }
    } catch (err: any) {
      setError(err.message || 'Failed to fetch messages');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const threadMap: Record<string, Thread> = {};
    const normalizeSubject = (s: string = "") => {
      if (!s) return "no-subject";
      let cleaned = s.toLowerCase();
      const prefixes = /^(?:re|fwd|aw|antw|回复|答复|:\\s*)+/i;
      let last = "";
      while (cleaned !== last) {
        last = cleaned;
        cleaned = cleaned.trim().replace(prefixes, '').trim();
      }
      cleaned = cleaned.replace(/\\[.*?\\]/g, '').trim();
      const fuzzy = cleaned.replace(/[^a-z0-9]/g, '');
      return fuzzy || "no-subject";
    };

    logs.forEach(log => {
      const email = log.recipient.toLowerCase();
      let campaignName = log.campaignName;
      let launchId = log.launchId;
      if (!launchId && campaignName.includes('[LID:')) {
        const match = campaignName.match(/(.*) \\[LID:(.*)\\]$/);
        if (match) {
          campaignName = match[1];
          launchId = match[2];
        }
      }
      const groupingId = launchId || campaignName;
      const normSubject = normalizeSubject(log.subject);
      const threadKey = \`\${email}:::\${groupingId}:::\${normSubject}\`;
      if (!threadMap[threadKey]) {
        threadMap[threadKey] = {
          id: threadKey,
          recipient: log.recipient,
          campaign: campaignName,
          launchId: launchId,
          messages: [],
          status: 'sent',
          lastMessageAt: '1970-01-01T00:00:00.000Z'
        };
      }
      threadMap[threadKey].messages.push({
        id: \`out_\${log.id || log.timestamp}\`,
        type: 'outbound',
        content: log.id?.startsWith('reply-') ? (log.error || 'Reply sent successfully.') : \`Outreach email sent as part of the \${campaignName} campaign.\`,
        timestamp: log.timestamp,
        subject: log.subject,
        campaign: campaignName,
        launchId: launchId
      });
      if (new Date(log.timestamp) > new Date(threadMap[threadKey].lastMessageAt)) {
        threadMap[threadKey].lastMessageAt = log.timestamp;
      }
    });

    imapData.forEach((t: any) => {
      const email = (t.recipient || "").toLowerCase();
      const normSubject = normalizeSubject(t.subject);
      const repliedAt = t.repliedAt || new Date().toISOString();
      const potentialKeys = Object.keys(threadMap).filter(key => {
        const [tEmail, , tNormSubject] = key.split(':::');
        return tEmail === email && tNormSubject === normSubject;
      });
      let bestKey = null;
      if (potentialKeys.length > 0) {
        const replyTime = new Date(repliedAt).getTime();
        let minDiff = Infinity;
        potentialKeys.forEach(key => {
          const thread = threadMap[key];
          const lastOutbound = [...thread.messages]
            .reverse()
            .find(m => m.type === 'outbound' && new Date(m.timestamp).getTime() <= replyTime);
          if (lastOutbound) {
            const diff = replyTime - new Date(lastOutbound.timestamp).getTime();
            if (diff >= 0 && diff < minDiff) {
              minDiff = diff;
              bestKey = key;
            }
          }
        });
        if (!bestKey) {
          bestKey = potentialKeys.reduce((prev, curr) => {
            const prevTime = new Date(threadMap[prev].lastMessageAt).getTime();
            const currTime = new Date(threadMap[curr].lastMessageAt).getTime();
            return currTime > prevTime ? curr : prev;
          });
        }
      }
      if (bestKey) {
        threadMap[bestKey].status = 'replied';
        threadMap[bestKey].messages.push({
          id: \`in_\${t.id}\`,
          type: 'inbound',
          content: t.inbound,
          timestamp: repliedAt,
          subject: t.subject
        });
        if (new Date(repliedAt) > new Date(threadMap[bestKey].lastMessageAt)) {
          threadMap[bestKey].lastMessageAt = repliedAt;
        }
      }
    });

    const finalThreads = Object.values(threadMap)
      .filter(t => t.messages.length > 0)
      .map(t => {
        const uniqueMap = new Map();
        t.messages.forEach(m => {
          if (!uniqueMap.has(m.id)) uniqueMap.set(m.id, m);
        });
        const sortedMessages = Array.from(uniqueMap.values()).sort((a, b) => 
          new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
        );
        t.messages = sortedMessages;
        return t;
      })
      .sort((a, b) => new Date(b.lastMessageAt).getTime() - new Date(a.lastMessageAt).getTime());
    
    setThreads(finalThreads);
  }, [logs, imapData]);

  useEffect(() => {
    fetchMessages();
    const interval = setInterval(fetchMessages, 60000);
    return () => clearInterval(interval);
  }, []);`;

content = content.replace(oldFetchRegex, newFetch);

// Finally, we don't need setTimeout in handleSendReply because the `logs` prop will automatically update and trigger a thread rebuild seamlessly
content = content.replace(
  "setTimeout(fetchMessages, 2000);",
  ""
);

fs.writeFileSync('src/components/Messages.tsx', content);
