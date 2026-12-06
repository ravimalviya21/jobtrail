import "server-only";
import type { ServerSupabase } from "@/lib/supabase/server";
import type { SavedViewPage } from "@/lib/constants";

export async function getSavedViews(supabase: ServerSupabase, page: SavedViewPage) {
  const { data, error } = await supabase
    .from("saved_views")
    .select("id, name, params")
    .eq("page", page)
    .order("name");
  if (error) throw error;
  return data;
}
