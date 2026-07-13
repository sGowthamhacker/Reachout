const fs = require('fs');
let content = fs.readFileSync('src/components/Messages.tsx', 'utf8');

content = content.replace(
  "thread.status === 'replied' ? 'bg-green-500/10 text-green-500' : 'bg-blue-500/10 text-blue-500'",
  "thread.status === 'replied' ? 'bg-green-500/10 text-green-500' : 'bg-white/10 text-white'"
);

fs.writeFileSync('src/components/Messages.tsx', content);
