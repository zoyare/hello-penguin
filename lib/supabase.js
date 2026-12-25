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
    .from("pet_state").select("state").eq("id", "zoyare").maybeSingle();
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
// 打卡记录同步到 checkins 表
export async function syncCheckin(date, coins, food) {
  if (!supabase) return false;
  const { error } = await supabase
    .from("checkins")
    .upsert({ checkin_date: date, reward_coins: coins, food }, { onConflict: "checkin_date" });
  return !error;
}
// 学习日志同步到 study_logs 表
export async function syncStudyLog(date, title, content, tags) {
  if (!supabase) return false;
  const { error } = await supabase
    .from("study_logs").insert({ log_date: date, title, content, tags });
  return !error;
}
export async function loadStudyLogs() {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from("study_logs").select("*").order("log_date", { ascending: false }).limit(50);
  return error ? [] : data;
}
