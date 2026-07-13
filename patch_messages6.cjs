const fs = require('fs');

let content = fs.readFileSync('src/components/Messages.tsx', 'utf8');

content = content.replace(
  "{msg.type === 'outbound' ? 'Outreach Sent' : 'Contact Replied'}",
  "{msg.type === 'outbound' ? (msg.id.includes('reply-') ? 'Reply Sent' : 'Outreach Sent') : 'Contact Replied'}"
);

fs.writeFileSync('src/components/Messages.tsx', content);
