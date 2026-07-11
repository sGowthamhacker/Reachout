import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'https://ebejguxqhdtoinbvfkhv.supabase.co';
const supabaseAnonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImViZWpndXhxaGR0b2luYnZma2h2Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODE0Mzk1MzYsImV4cCI6MjA5NzAxNTUzNn0.8rFfwol3d8Xbh9SAph4KOALcTnei5evfZ-PLCqeLvg4';
const supabase = createClient(supabaseUrl, supabaseAnonKey);
async function run() {
  const log = {
    id: `test-log-${Date.now()}`,
    recipient: 'test@example.com',
    subject: 'Test Verification Subject',
    campaignName: 'MX Verification Run - Quick Send',
    status: 'success',
    timestamp: new Date().toISOString(),
    error: null
  };
  const { data, error } = await supabase.from('logs').insert([log]);
  console.log('Insert Result - Error:', error);
  console.log('Insert Result - Data:', data);
}
run();
