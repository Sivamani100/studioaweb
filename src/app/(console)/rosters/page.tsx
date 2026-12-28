import { requireConsoleSession } from "@/lib/auth";
import { RostersClient } from "@/components/RostersClient";

export default async function RostersPage() {
  const { supabase, profile } = await requireConsoleSession();

  const [
    { data: assignments },
    { data: shifts },
    { data: staff },
    { data: teams },
    { data: departments },
    { data: branches },
    { data: swaps },
  ] = await Promise.all([
    supabase
      .from("shift_assignments")
      .select("*, shifts(name, shift_type), profiles!shift_assignments_target_user_id_fkey(full_name), teams(name), departments(name), branches(name)")
      .eq("org_id", profile.org_id)
      .order("effective_from", { ascending: false })
      .limit(50),
    supabase.from("shifts").select("*").eq("org_id", profile.org_id).eq("is_active", true),
    supabase.from("profiles").select("id, full_name, employee_code, team_id, department_id, branch_id").eq("org_id", profile.org_id).eq("account_status", "active").order("full_name"),
    supabase.from("teams").select("id, name").eq("org_id", profile.org_id),
    supabase.from("departments").select("id, name").eq("org_id", profile.org_id),
    supabase.from("branches").select("id, name").eq("org_id", profile.org_id),
    supabase
      .from("shift_swap_requests")
      .select("*, profiles!shift_swap_requests_requester_id_fkey(full_name), shifts(name)")
      .eq("org_id", profile.org_id)
      .eq("status", "pending"),
  ]);

  return (
    <RostersClient
      adminProfile={profile}
      assignments={assignments ?? []}
      shifts={shifts ?? []}
      staff={staff ?? []}
      teams={teams ?? []}
      departments={departments ?? []}
      branches={branches ?? []}
      swaps={swaps ?? []}
    />
  );
}
