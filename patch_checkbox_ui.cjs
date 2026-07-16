const fs = require('fs');
let content = fs.readFileSync('src/components/MXValidator.tsx', 'utf8');

const oldUI = `        {/* Provider Selection */}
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
        </div>`;

const newUI = `        {/* Provider Selection */}
        <div className={\`mt-4 p-5 rounded-2xl border \${theme === 'light' ? 'bg-white border-slate-200' : 'bg-[#111111] border-neutral-800'}\`}>
          <div className="mb-4">
            <h4 className={\`text-sm font-semibold mb-1 \${theme === 'light' ? 'text-slate-800' : 'text-neutral-200'}\`}>Provider Priority Queue</h4>
            <p className={\`text-xs \${theme === 'light' ? 'text-slate-500' : 'text-neutral-500'}\`}>Select which APIs to query. The system will cascade through them in this exact order.</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {[
              "MailboxLayer API",
              "MailboxLayer API (Backup)",
              "EmailAwesome API",
              "EmailAwesome API (Backup)",
              "EmailAwesome API (Fallback)"
            ].map((provider, index) => {
              const isChecked = allowedProviders.includes(provider);
              return (
                <label 
                  key={provider} 
                  className={\`flex items-center gap-3 p-3 rounded-xl border cursor-pointer transition-all duration-200 \${
                    isChecked 
                      ? (theme === 'light' ? 'bg-red-50/50 border-red-200' : 'bg-red-950/20 border-red-900/50') 
                      : (theme === 'light' ? 'bg-slate-50 border-slate-200' : 'bg-neutral-900/50 border-neutral-800')
                  } \${(isValidating || sendingState === 'sending') ? 'opacity-50 pointer-events-none' : 'hover:scale-[1.02]'}\`}
                >
                  <div className={\`flex items-center justify-center w-6 h-6 rounded-full text-[10px] font-bold \${
                    isChecked
                      ? (theme === 'light' ? 'bg-red-100 text-red-600' : 'bg-red-900/50 text-red-400')
                      : (theme === 'light' ? 'bg-slate-200 text-slate-500' : 'bg-neutral-800 text-neutral-500')
                  }\`}>
                    {index + 1}
                  </div>
                  <div className="flex-1">
                    <span className={\`text-xs font-semibold block \${isChecked ? (theme === 'light' ? 'text-red-900' : 'text-red-200') : (theme === 'light' ? 'text-slate-600' : 'text-neutral-400')}\`}>
                      {provider.replace(/ API$/, '')}
                    </span>
                  </div>
                  <input
                    type="checkbox"
                    className="sr-only"
                    checked={isChecked}
                    onChange={(ev) => {
                      if (ev.target.checked) {
                        setAllowedProviders([...allowedProviders, provider]);
                      } else {
                        setAllowedProviders(allowedProviders.filter(p => p !== provider));
                      }
                    }}
                    disabled={isValidating || sendingState === 'sending'}
                  />
                  <div className={\`w-4 h-4 rounded flex items-center justify-center border transition-colors \${
                    isChecked 
                      ? 'bg-red-500 border-red-500 text-white' 
                      : (theme === 'light' ? 'border-slate-300' : 'border-neutral-600')
                  }\`}>
                    {isChecked && <ShieldCheck className="w-3 h-3" />}
                  </div>
                </label>
              );
            })}
          </div>
        </div>`;

content = content.replace(oldUI, newUI);
fs.writeFileSync('src/components/MXValidator.tsx', content);
