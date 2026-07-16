const fs = require('fs');
let content = fs.readFileSync('api/index.ts', 'utf8');

const replacement = `      if ((!allowedProviders || allowedProviders.includes("EmailAwesome API (Fallback)")) && parts.length === 2 && /^[a-zA-Z0-9.-]+\\.[a-zA-Z]{2,}$/.test(parts[1])) {
        try {
          const addresses = await resolveMxAsync(parts[1].trim());
          const mxFound = addresses && addresses.length > 0;
          return res.json({
             status: "ok",
             isValid: false, // We mark this as false because DNS alone cannot verify the exact mailbox
             data: { format_valid: true, mx_found: mxFound, smtp_check: false, fallback: true, provider: "EmailAwesome API (Fallback)", reason: "API limits reached. Domain exists but inbox cannot be verified." }
          });
        } catch (mxError) {
          return res.json({
             status: "ok",
             isValid: false,
             data: { format_valid: true, mx_found: false, smtp_check: false, error: "DNS lookup failed", fallback: true, provider: "EmailAwesome API (Fallback)" }
          });
        }
      } else {
         return res.json({
             status: "ok",
             isValid: false,
             data: { format_valid: false, mx_found: false, smtp_check: false, error: "Validation failed or skipped", fallback: true, provider: "None" }
         });
      }`;

content = content.replace(
  `      if ((!allowedProviders || allowedProviders.includes("EmailAwesome API (Fallback)")) && parts.length === 2 && /^[a-zA-Z0-9.-]+\\.[a-zA-Z]{2,}$/.test(parts[1])) {
        try {
          const addresses = await resolveMxAsync(parts[1].trim());
          const mxFound = addresses && addresses.length > 0;
          return res.json({
             status: "ok",
             isValid: false, // We mark this as false because DNS alone cannot verify the exact mailbox
             data: { format_valid: true, mx_found: mxFound, smtp_check: false, fallback: true, provider: "EmailAwesome API (Fallback)", reason: "API limits reached. Domain exists but inbox cannot be verified." }
          });
        } catch (mxError) {
          return res.json({
             status: "ok",
             isValid: false,
             data: { format_valid: true, mx_found: false, smtp_check: false, error: "DNS lookup failed", fallback: true, provider: "EmailAwesome API (Fallback)" }
          });
        }
      } else {
         return res.json({
             status: "ok",
             isValid: false,
             data: { format_valid: false, mx_found: false, smtp_check: false, error: "Invalid format", fallback: true, provider: "EmailAwesome API (Fallback)" }
         });
      }`,
  replacement
);

fs.writeFileSync('api/index.ts', content);
