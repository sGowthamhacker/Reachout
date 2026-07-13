const fs = require('fs');
let content = fs.readFileSync('src/components/Messages.tsx', 'utf8');

const optimisticReply = `
        const newLog = {
          id: 'reply-' + Date.now(),
          recipient: currentThread.recipient,
          subject: subject,
          campaignName: currentThread.launchId ? \`\${currentThread.campaign} [LID:\${currentThread.launchId}]\` : currentThread.campaign,
          status: 'success',
          timestamp: new Date().toISOString(),
          error: replyText
        };
        
        // Optimistic update
        setThreads(prev => prev.map(t => {
          if (t.id === currentThread.id) {
            return {
              ...t,
              lastMessageAt: newLog.timestamp,
              messages: [
                ...t.messages,
                {
                  id: newLog.id,
                  type: 'outbound',
                  content: replyText,
                  timestamp: newLog.timestamp,
                  subject: newLog.subject,
                  campaign: currentThread.campaign,
                  launchId: currentThread.launchId
                }
              ]
            };
          }
          return t;
        }).sort((a, b) => new Date(b.lastMessageAt).getTime() - new Date(a.lastMessageAt).getTime()));

        try {
`;

content = content.replace(
  /const newLog = \{\s*id: 'reply-' \+ Date\.now\(\),\s*recipient: currentThread\.recipient,\s*subject: subject,\s*campaignName: currentThread\.launchId \? `\$\{currentThread\.campaign\} \[LID:\$\{currentThread\.launchId\}\]` : currentThread\.campaign,\s*status: 'success',\s*timestamp: new Date\(\)\.toISOString\(\),\s*error: replyText\s*\};\s*try \{/,
  optimisticReply
);

fs.writeFileSync('src/components/Messages.tsx', content);
