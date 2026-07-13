const fs = require('fs');
let content = fs.readFileSync('src/components/Messages.tsx', 'utf8');

content = content.replace(
  "type: 'outbound',",
  "type: 'outbound' as 'inbound' | 'outbound',"
);

fs.writeFileSync('src/components/Messages.tsx', content);
