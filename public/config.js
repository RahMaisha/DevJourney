// ── CONFIG ───────────────────────────────────────────────────────────────────
// Fill these in from Supabase → Settings → API.
//
// SUPABASE_ANON_KEY must be the "anon" / "public" key. It is designed to ship
// in client code and is safe there ONLY because Row Level Security is enabled
// (see supabase/schema.sql). Never put the service_role key here — it bypasses
// every policy and would let anyone reading this file own the database.
//
// Leave both empty and the app falls back to the local guild stub: everything
// still works, nothing is shared.

const SUPABASE_URL      = 'https://phxamwnienyjadbglyuz.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InBoeGFtd25pZW55amFkYmdseXV6Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODcyNTE0MjksImV4cCI6MjEwMjgyNzQyOX0.vf2E8g1TLEw2cOxwMoJl6cciHwZ5EGNhimuHu5K9SHo';

function supabaseConfigured() {
  return Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);
}
