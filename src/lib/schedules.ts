import { supabase, type Schedule, type User } from "./supabase";

export async function fetchUsers(): Promise<User[]> {
  const { data, error } = await supabase
    .from("users")
    .select("id, name")
    .order("id");
  if (error) throw error;
  return data ?? [];
}

export async function fetchUser(userId: number): Promise<User | null> {
  const { data, error } = await supabase
    .from("users")
    .select("id, name")
    .eq("id", userId)
    .maybeSingle();
  if (error) throw error;
  return data;
}

// 指定ユーザーの、指定期間(両端含む)の予定
export async function fetchSchedulesForUserInRange(
  userId: number,
  fromDate: string,
  toDate: string
): Promise<Schedule[]> {
  const { data, error } = await supabase
    .from("schedules")
    .select("*")
    .eq("user_id", userId)
    .gte("date", fromDate)
    .lte("date", toDate)
    .order("date")
    .order("start_time");
  if (error) throw error;
  return data ?? [];
}

// 指定日の全員の予定
export async function fetchSchedulesForDate(date: string): Promise<Schedule[]> {
  const { data, error } = await supabase
    .from("schedules")
    .select("*")
    .eq("date", date)
    .order("start_time");
  if (error) throw error;
  return data ?? [];
}

// 指定期間(両端含む)の全員の予定（カレンダーのヒートマップ用）
export async function fetchSchedulesInRange(
  fromDate: string,
  toDate: string
): Promise<Schedule[]> {
  const { data, error } = await supabase
    .from("schedules")
    .select("*")
    .gte("date", fromDate)
    .lte("date", toDate);
  if (error) throw error;
  return data ?? [];
}

export async function createSchedule(input: {
  user_id: number;
  date: string;
  start_time: string; // HH:MM:SS
  end_time: string;
  title: string;
}): Promise<Schedule> {
  const { data, error } = await supabase
    .from("schedules")
    .insert(input)
    .select("*")
    .single();
  if (error) throw error;
  return data;
}

export async function updateSchedule(
  id: number,
  patch: Partial<Pick<Schedule, "start_time" | "end_time" | "title">>
): Promise<Schedule> {
  const { data, error } = await supabase
    .from("schedules")
    .update(patch)
    .eq("id", id)
    .select("*")
    .single();
  if (error) throw error;
  return data;
}

export async function deleteSchedule(id: number): Promise<void> {
  const { error } = await supabase.from("schedules").delete().eq("id", id);
  if (error) throw error;
}
