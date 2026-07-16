const fs = require('fs');
let content = fs.readFileSync('src/components/SettingsControl.tsx', 'utf8');

content = content.replace(
  'const startOfMonth = now.getTime() - 30 * 24 * 60 * 60 * 1000;',
  'const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).getTime();'
);

fs.writeFileSync('src/components/SettingsControl.tsx', content);
