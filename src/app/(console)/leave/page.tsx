import { requireConsoleSession } from "@/lib/auth";
import { LeaveClient } from "@/components/LeaveClient";

export default async function LeavePage() {
  const { supabase, profile } = await requireConsoleSession();
  const year = new Date().getFullYear();

  const [{ data: requests }, { data: leaveTypes }, { data: balances }, { data: staff }] = await Promise.all([
    supabase
      .from("leave_requests")
      .select("*, profiles!leave_requests_user_id_fkey(full_name, employee_code, team_id), leave_types(name, code)")
      .eq("org_id", profile.org_id)
      .order("created_at", { ascending: false })
      .limit(100),
    supabase.from("leave_types").select("*").eq("org_id", profile.org_id).order("name"),
    supabase
      .from("leave_balances")
      .select("*, profiles!leave_balances_user_id_fkey(full_name, employee_code), leave_types(name, code)")
      .eq("org_id", profile.org_id)
      .eq("leave_year", year),
    supabase.from("profiles").select("id, full_name, employee_code").eq("org_id", profile.org_id).eq("account_status", "active").order("full_name"),
  ]);

  return (
    <LeaveClient
      adminProfile={profile}
      requests={requests ?? []}
      leaveTypes={leaveTypes ?? []}
      balances={balances ?? []}
      staff={staff ?? []}
      year={year}
    />
  );
}
