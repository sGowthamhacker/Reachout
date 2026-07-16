const fs = require('fs');
let content = fs.readFileSync('src/components/MXValidator.tsx', 'utf8');

const replacement = `  const now = new Date();
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
  
  const hasUsageTable = apiUsage.length > 0;
  const getProviderCounts = (providerName: string) => {
    if (hasUsageTable) {
      return apiUsage.filter(u => {
        if (u.type !== 'validation' || u.provider !== providerName) return false;
        return new Date(u.timestamp).getTime() >= startOfMonth;
      }).length;
    }
    return validationLogs.filter(log => {
      if (log.provider !== providerName) return false;
      return new Date(log.timestamp).getTime() >= startOfMonth;
    }).length;
  };`;

content = content.replace(
  `  const hasUsageTable = apiUsage.length > 0;
  const getProviderCounts = (providerName: string) => {
    if (hasUsageTable) {
      return apiUsage.filter(u => u.type === 'validation' && u.provider === providerName).length;
    }
    return validationLogs.filter(log => log.provider === providerName).length;
  };`,
  replacement
);

fs.writeFileSync('src/components/MXValidator.tsx', content);
