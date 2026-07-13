import { createClient } from "@supabase/supabase-js";
import 'dotenv/config';

const supabaseUrl = process.env.SUPABASE_URL || 'https://ebejguxqhdtoinbvfkhv.supabase.co';
const supabaseAnonKey = process.env.SUPABASE_ANON_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImViZWpndXhxaGR0b2luYnZma2h2Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODE0Mzk1MzYsImV4cCI6MjA5NzAxNTUzNn0.8rFfwol3d8Xbh9SAph4KOALcTnei5evfZ-PLCqeLvg4';
const supabase = createClient(supabaseUrl, supabaseAnonKey);

async function run() {
    const { data } = await supabase.from('logs').select('id, error').order('timestamp', { ascending: false }).limit(10);
    console.log(data);
}
run();
