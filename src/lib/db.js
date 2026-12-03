import { supabase } from "./supabaseClient.js";
export function must({ data, error }) { if (error) throw new Error(error.message); return data; }
export const destinationRow = async (slug) => must(await supabase.from("destinations").select("id,slug,name").eq("slug", slug).maybeSingle());
