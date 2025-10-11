import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.SUPABASE_URL!;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE!;

if (!supabaseUrl || !supabaseServiceKey) {
  throw new Error('Missing Supabase environment variables');
}

// Create Supabase client with service role key for server-side operations
export const supabase = createClient(supabaseUrl, supabaseServiceKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false
  }
});

// Database types
export interface Book {
  id: string;
  title: string;
  author: string;
  title_norm: string;
  author_norm: string;
  cover_url?: string;
  created_at: string;
}

export interface Highlight {
  id: string;
  book_id: string;
  text: string;
  location?: string;
  added_at?: string;
  hash: string;
  created_at: string;
}

export interface Note {
  book_id: string;
  markdown: string;
  updated_at: string;
}

export interface ImportHighlight {
  title: string;
  author: string;
  text: string;
  location?: string;
  addedAtISO?: string;
  hash: string;
}
