const fs = require('fs');
let content = fs.readFileSync('src/components/Messages.tsx', 'utf8');

content = content.replace(
  "h4 className={`text-[11px] md:text-xs font-bold mb-2 truncate ${msg.type === 'outbound' ? 'text-neutral-300' : 'text-white'}`}",
  "h4 className={`text-[11px] md:text-xs font-bold mb-2 truncate ${msg.type === 'outbound' ? (msg.id.includes('reply-') ? 'text-blue-200' : 'text-neutral-300') : 'text-white'}`}"
);

fs.writeFileSync('src/components/Messages.tsx', content);
