import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'https://ebejguxqhdtoinbvfkhv.supabase.co';
const supabaseAnonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImViZWpndXhxaGR0b2luYnZma2h2Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODE0Mzk1MzYsImV4cCI6MjA5NzAxNTUzNn0.8rFfwol3d8Xbh9SAph4KOALcTnei5evfZ-PLCqeLvg4';
const supabase = createClient(supabaseUrl, supabaseAnonKey);
async function run() {
  const { data, error } = await supabase.rpc('get_schema_info').select('*');
  // If rpc get_schema_info doesn't exist, we can select from any existing record and look at keys
  const { data: sampleData } = await supabase.from('logs').select('*').limit(1);
  console.log('Sample Data keys:', sampleData ? Object.keys(sampleData[0]) : 'None');
  console.log('Sample Data row:', sampleData ? sampleData[0] : 'None');
}
run();
