const fs = require('fs');

let content = fs.readFileSync('src/components/Messages.tsx', 'utf8');

// 1. Save reply text in `error`
content = content.replace(
  "timestamp: new Date().toISOString()",
  "timestamp: new Date().toISOString(),\n          error: replyText"
);

// 2. Display the reply text or fallback
content = content.replace(
  "content: `Outreach email sent as part of the ${campaignName} campaign.`",
  "content: log.id?.startsWith('reply-') ? (log.error || 'Reply sent successfully.') : `Outreach email sent as part of the ${campaignName} campaign.`"
);

fs.writeFileSync('src/components/Messages.tsx', content);
