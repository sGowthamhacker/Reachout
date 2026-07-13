const fs = require('fs');
let content = fs.readFileSync('src/components/Messages.tsx', 'utf8');

// Update icon container color
content = content.replace(
  "isOutbound ? 'bg-blue-500/10 text-blue-500' : 'bg-green-500/10 text-green-500'",
  "isOutbound ? 'bg-white/10 text-white' : 'bg-green-500/10 text-green-500'"
);

// Update bubble background color
content = content.replace(
  "isReply ? 'bg-blue-600 text-white rounded-2xl rounded-tr-sm shadow-md' : 'bg-neutral-900/50 border border-neutral-800 text-neutral-400 rounded-2xl rounded-tr-sm'",
  "isReply ? 'bg-neutral-200 text-neutral-950 rounded-2xl rounded-tr-sm shadow-md' : 'bg-neutral-900/50 border border-neutral-800 text-neutral-400 rounded-2xl rounded-tr-sm'"
);

// Update subject text color
content = content.replace(
  "isReply ? 'text-blue-200' : 'text-neutral-600'",
  "isReply ? 'text-neutral-500' : 'text-neutral-600'"
);

fs.writeFileSync('src/components/Messages.tsx', content);
