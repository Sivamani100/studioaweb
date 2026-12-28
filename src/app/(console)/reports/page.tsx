import { requireConsoleSession } from "@/lib/auth";
import { ReportsClient } from "@/components/ReportsClient";

export default async function ReportsPage() {
  const { supabase, profile } = await requireConsoleSession();
  const since = new Date(Date.now() - 30 * 86400 * 1000).toISOString().slice(0, 10);

  const [{ data: days }, { data: branches }, { data: leaves }] = await Promise.all([
    supabase
      .from("attendance_days")
      .select("*, profiles!attendance_days_user_id_fkey(full_name, employee_code, branch_id)")
      .eq("org_id", profile.org_id)
      .gte("work_date", since)
      .order("work_date", { ascending: false }),
    supabase.from("branches").select("id, name").eq("org_id", profile.org_id),
    supabase
      .from("leave_requests")
      .select("working_days_count, status, leave_types(name)")
      .eq("org_id", profile.org_id)
      .eq("status", "approved")
      .gte("start_date", since),
  ]);

  return <ReportsClient since={since} days={days ?? []} branches={branches ?? []} leaves={leaves ?? []} />;
}
