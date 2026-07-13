const fs = require('fs');

let content = fs.readFileSync('src/components/Messages.tsx', 'utf8');

// Replace the message container background
content = content.replace(
  /\<div className=\{\`\$\{\s*msg\.type === 'outbound'\s*\?\s*'bg-neutral-900\/50 border border-neutral-800'\s*:\s*'bg-white\/5 border-l-4 border-l-green-500 shadow-xl shadow-green-950\/10'\s*\}\s*rounded-2xl p-4 md:p-5 max-w-full md:max-w-2xl break-words overflow-hidden\`\}\>/,
  `<div className={\`\${
                      msg.type === 'outbound' 
                        ? (msg.id.includes('reply-') ? 'bg-blue-950/20 border-l-4 border-l-blue-500 shadow-xl shadow-blue-950/10' : 'bg-neutral-900/50 border border-neutral-800')
                        : 'bg-green-950/20 border-l-4 border-l-green-500 shadow-xl shadow-green-950/10'
                    } rounded-2xl p-4 md:p-5 max-w-full md:max-w-2xl break-words overflow-hidden\`}>`
);

// Replace the text styling for content
content = content.replace(
  /\<p className=\{\`text-\[11px\] md:text-sm leading-relaxed whitespace-pre-wrap \$\{\s*msg\.type === 'outbound' \? 'text-neutral-500' : 'text-white font-medium'\s*\}\`\}\>/,
  `<p className={\`text-[11px] md:text-sm leading-relaxed whitespace-pre-wrap \${
                        msg.type === 'outbound' ? (msg.id.includes('reply-') ? 'text-blue-50 font-medium' : 'text-neutral-500') : 'text-white font-medium'
                      }\`}>`
);

fs.writeFileSync('src/components/Messages.tsx', content);
