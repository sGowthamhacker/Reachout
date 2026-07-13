const fs = require('fs');
let content = fs.readFileSync('src/components/Messages.tsx', 'utf8');

content = content.replace(
  'if (data.success) {',
  'if (data.status === "ok" || data.success) {'
);

fs.writeFileSync('src/components/Messages.tsx', content);
