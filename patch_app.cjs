const fs = require('fs');
let content = fs.readFileSync('src/App.tsx', 'utf8');
content = content.replace(
  '<Messages fetchWithAuth={fetchWithAuth} logs={logs} />',
  '<Messages fetchWithAuth={fetchWithAuth} logs={logs} smtpSettings={smtpSettings} />'
);
fs.writeFileSync('src/App.tsx', content);
