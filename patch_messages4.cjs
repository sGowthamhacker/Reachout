const fs = require('fs');
let content = fs.readFileSync('src/components/Messages.tsx', 'utf8');

// add import { supabase } from '../lib/supabase';
content = content.replace(
  "import { SendLog } from '../types';",
  "import { SendLog } from '../types';\nimport { supabase } from '../lib/supabase';"
);

// inside handleSendReply
const afterSend = `      const data = await res.json();
      if (data.status === "ok" || data.success) {
        
        // Log the reply so it appears in the thread
        const newLog = {
          id: 'reply-' + Date.now(),
          recipient: currentThread.recipient,
          subject: subject,
          campaignName: currentThread.launchId ? \`\${currentThread.campaign} [LID:\${currentThread.launchId}]\` : currentThread.campaign,
          status: 'success',
          timestamp: new Date().toISOString()
        };
        try {
          await supabase.from('logs').insert(newLog);
        } catch(e) {
          console.error("Failed to insert log", e);
        }

        setReplyText('');
        setShowReplyBox(false);`;

content = content.replace(
  /      const data = await res\.json\(\);\n      if \(data\.status === "ok" \|\| data\.success\) \{\n        setReplyText\(''\);\n        setShowReplyBox\(false\);/,
  afterSend
);

fs.writeFileSync('src/components/Messages.tsx', content);
