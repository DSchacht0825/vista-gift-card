// Supabase Configuration
const SUPABASE_URL = 'https://uncsketmxccaxtbfcjuq.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InVuY3NrZXRteGNjYXh0YmZjanVxIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzEzNTU0ODIsImV4cCI6MjA4NjkzMTQ4Mn0.1FHmKqDZMdFMhmjwUNDv-pUUtKnFVtBaAnVV_Qge-dg';

// Initialize Supabase client (CDN exposes it as supabase.createClient)
const { createClient } = supabase;
const db = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
