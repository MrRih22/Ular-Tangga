import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const supabaseConfigured = Boolean(url && key);

if (!supabaseConfigured) {
  console.error(
    'VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY belum diisi (.env lokal atau Environment variables di Netlify).'
  );
}

// Fallback placeholder agar createClient tidak melempar error dan app tidak layar putih;
// request akan gagal dan ditangani UI (pesan error + Coba lagi).
export const supabase = createClient(
  url || 'https://placeholder.supabase.co',
  key || 'placeholder-key',
  { realtime: { params: { eventsPerSecond: 10 } } }
);
