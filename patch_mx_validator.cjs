const fs = require('fs');
let content = fs.readFileSync('src/components/MXValidator.tsx', 'utf8');

// Insert State
content = content.replace(
  'const [selectedEmails, setSelectedEmails] = useState<string[]>([]);',
  `const [selectedEmails, setSelectedEmails] = useState<string[]>([]);
  const [allowedProviders, setAllowedProviders] = useState<string[]>([
    "MailboxLayer API",
    "MailboxLayer API (Backup)",
    "EmailAwesome API",
    "EmailAwesome API (Backup)",
    "EmailAwesome API (Fallback)"
  ]);`
);

// Insert fetch param
content = content.replace(
  `body: JSON.stringify({ email: e })`,
  `body: JSON.stringify({ email: e, allowedProviders })`
);

// Insert UI
content = content.replace(
  '          </button>\n        </div>\n\n        {/* API Usage Stats */}',
  `          </button>
        
        {/* Provider Selection */}
        <div className={\`mt-4 p-4 rounded-xl border \${theme === 'light' ? 'bg-slate-50 border-slate-200' : 'bg-neutral-900 border-neutral-800/80'}\`}>
          <h4 className={\`text-sm font-semibold mb-3 \${theme === 'light' ? 'text-slate-800' : 'text-neutral-200'}\`}>Select Verification Providers</h4>
          <div className="flex flex-wrap gap-4">
            {[
              "MailboxLayer API",
              "MailboxLayer API (Backup)",
              "EmailAwesome API",
              "EmailAwesome API (Backup)",
              "EmailAwesome API (Fallback)"
            ].map(provider => (
              <label key={provider} className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  className={\`rounded w-4 h-4 \${theme === 'light' ? 'border-slate-300' : 'border-neutral-600 bg-neutral-800'}\`}
                  checked={allowedProviders.includes(provider)}
                  onChange={(ev) => {
                    if (ev.target.checked) {
                      setAllowedProviders([...allowedProviders, provider]);
                    } else {
                      setAllowedProviders(allowedProviders.filter(p => p !== provider));
                    }
                  }}
                  disabled={isValidating || sendingState === 'sending'}
                />
                <span className={\`text-xs \${theme === 'light' ? 'text-slate-600' : 'text-neutral-400'}\`}>{provider}</span>
              </label>
            ))}
          </div>
        </div>

        </div>

        {/* API Usage Stats */}`
);

fs.writeFileSync('src/components/MXValidator.tsx', content);
