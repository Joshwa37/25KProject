import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || "https://acsixfdoysbnuypyzypt.supabase.co";
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "sb_publishable_oo59aJZl6k939WHRc5yqJA_CpQsPcds";

if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
  if (typeof window !== "undefined") {
    console.warn("Supabase environment variables are missing. Using default project credentials.");
  }
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey);
