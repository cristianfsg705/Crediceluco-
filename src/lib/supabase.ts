import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { CONFIG } from '../config';

const url = import.meta.env.VITE_SUPABASE_URL || CONFIG.supabaseUrl;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY || CONFIG.supabaseAnonKey;

export const isSupabaseConfigured =
  /^https?:\/\//i.test(url) &&
  !url.includes('PEGAR_AQUI') &&
  !key.includes('PEGAR_AQUI') &&
  key.trim().length > 0;

export const supabase: SupabaseClient = isSupabaseConfigured
  ? createClient(url, key)
  : createClient('https://placeholder.supabase.co', 'placeholder-anon-key');
