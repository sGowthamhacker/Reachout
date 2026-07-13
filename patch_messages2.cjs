const fs = require('fs');

let content = fs.readFileSync('src/components/Messages.tsx', 'utf8');

content = content.replace(
  "body: JSON.stringify({",
  "body: JSON.stringify({\n          task: 'reply',"
);

fs.writeFileSync('src/components/Messages.tsx', content);
