import { createClient } from "@supabase/supabase-js";

// 配置了 NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY 时走云端，
// 否则返回 null，页面回退到 localStorage。
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

export const supabase = url && anonKey ? createClient(url, anonKey) : null;
export const cloudEnabled = Boolean(supabase);

// 宠物状态云端读写（单行表 pet_state，id 固定为 'zoyare'）
export async function loadPetState() {
  if (!supabase) return null;
  const { data, error } = await supabase
    .from("pet_state")
    .select("state")
    .eq("id", "zoyare")
    .maybeSingle();
  if (error) return null;
  return data?.state ?? null;
}

export async function savePetState(state) {
  if (!supabase) return false;
  const { error } = await supabase
    .from("pet_state")
    .upsert({ id: "zoyare", state, updated_at: new Date().toISOString() });
  return !error;
}
