const { execSync } = require('child_process');

try {
  execSync('psql $DATABASE_URL -c "ALTER TABLE public.logs ADD COLUMN IF NOT EXISTS body TEXT;"');
  console.log('Added body column to logs table');
} catch(e) {
  console.error(e.message);
}
