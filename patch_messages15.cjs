const fs = require('fs');
let content = fs.readFileSync('src/components/Messages.tsx', 'utf8');

// Update content text color for outreach sent
content = content.replace(
  "text-neutral-400 rounded-2xl rounded-tr-sm",
  "text-neutral-300 rounded-2xl rounded-tr-sm"
);

fs.writeFileSync('src/components/Messages.tsx', content);
