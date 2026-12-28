import { requireConsoleSession } from "@/lib/auth";
import { OvertimeClient } from "@/components/OvertimeClient";

export default async function OvertimePage() {
  const { supabase, profile } = await requireConsoleSession();
  const { data: claims } = await supabase
    .from("overtime_compoff_requests")
    .select("*, profiles!overtime_compoff_requests_user_id_fkey(full_name, employee_code, branches(name))")
    .eq("org_id", profile.org_id)
    .order("work_date", { ascending: false });

  return <OvertimeClient adminProfile={profile} claims={claims ?? []} />;
}
