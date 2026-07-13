const fs = require('fs');
let content = fs.readFileSync('src/components/Messages.tsx', 'utf8');

// Update subject text color: isOutbound ? (isReply ? 'text-neutral-500' : 'text-neutral-600') : 'text-neutral-400'
// Change to: isOutbound ? (isReply ? 'text-neutral-600' : 'text-neutral-500') : 'text-neutral-400'
content = content.replace(
  "isOutbound ? (isReply ? 'text-neutral-500' : 'text-neutral-600') : 'text-neutral-400'",
  "isOutbound ? (isReply ? 'text-neutral-600' : 'text-neutral-500') : 'text-neutral-400'"
);

// Timestamp color
content = content.replace(
  "<span className=\"text-[10px] font-mono text-neutral-600\">",
  "<span className=\"text-[10px] font-mono text-neutral-500\">"
);

fs.writeFileSync('src/components/Messages.tsx', content);
