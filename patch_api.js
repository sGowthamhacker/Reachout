const fs = require('fs');
let content = fs.readFileSync('api/index.ts', 'utf8');
content = content.replace(
  'const { email } = req.body;',
  'const { email, allowedProviders } = req.body;'
);

content = content.replace(
  'const mbKeysRaw = [',
  `const mbKeysRaw = [
        { key: mbApiKey1, name: "MailboxLayer API" },
        { key: mbApiKey2, name: "MailboxLayer API (Backup)" }
      ].filter(item => !!item.key && (!allowedProviders || allowedProviders.includes(item.name)));
      /*`
);
content = content.replace(
  '].filter(item => !!item.key);',
  `*/`
);

content = content.replace(
  'const eaKeysRaw = [',
  `const eaKeysRaw = [
        { key: eaApiKey1, name: "EmailAwesome API" },
        { key: eaApiKey2, name: "EmailAwesome API (Backup)" }
      ].filter(item => !!item.key && (!allowedProviders || allowedProviders.includes(item.name)));
      /*`
);

fs.writeFileSync('api/index.ts', content);
