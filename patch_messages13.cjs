const fs = require('fs');
let content = fs.readFileSync('src/components/Messages.tsx', 'utf8');

content = content.replace(
  "type: 'outbound',\n                  content: replyText,",
  "type: 'outbound' as 'inbound' | 'outbound',\n                  content: replyText,"
);

fs.writeFileSync('src/components/Messages.tsx', content);
