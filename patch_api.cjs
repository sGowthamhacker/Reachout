const fs = require('fs');
let content = fs.readFileSync('api/index.ts', 'utf8');

// Just replace the body extraction
content = content.replace(
  'const { email } = req.body;',
  'const { email, allowedProviders } = req.body;'
);

// We need to carefully replace the array filtering.
content = content.replace(
  `const mbKeysRaw = [
        { key: mbApiKey1, name: "MailboxLayer API" },
        { key: mbApiKey2, name: "MailboxLayer API (Backup)" }
      ].filter(item => !!item.key);`,
  `const mbKeysRaw = [
        { key: mbApiKey1, name: "MailboxLayer API" },
        { key: mbApiKey2, name: "MailboxLayer API (Backup)" }
      ].filter(item => !!item.key && (!allowedProviders || allowedProviders.includes(item.name)));`
);

content = content.replace(
  `const eaKeysRaw = [
        { key: eaApiKey1, name: "EmailAwesome API" },
        { key: eaApiKey2, name: "EmailAwesome API (Backup)" }
      ].filter(item => !!item.key);`,
  `const eaKeysRaw = [
        { key: eaApiKey1, name: "EmailAwesome API" },
        { key: eaApiKey2, name: "EmailAwesome API (Backup)" }
      ].filter(item => !!item.key && (!allowedProviders || allowedProviders.includes(item.name)));`
);

// We also need to restrict Fallback
content = content.replace(
  `if (parts.length === 2 && /^[a-zA-Z0-9.-]+\\.[a-zA-Z]{2,}$/.test(parts[1])) {`,
  `if ((!allowedProviders || allowedProviders.includes("EmailAwesome API (Fallback)")) && parts.length === 2 && /^[a-zA-Z0-9.-]+\\.[a-zA-Z]{2,}$/.test(parts[1])) {`
)

fs.writeFileSync('api/index.ts', content);
