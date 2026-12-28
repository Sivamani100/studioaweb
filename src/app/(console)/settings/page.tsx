import { requireConsoleSession } from "@/lib/auth";
import { SettingsClient } from "@/components/SettingsClient";

export default async function SettingsPage() {
  const { supabase, profile } = await requireConsoleSession();

  const [
    { data: org },
    { data: branches },
    { data: locations },
    { data: shifts },
    { data: holidays },
    { data: policies },
    { data: kiosks },
    { data: delegations },
    { data: managers },
    { data: auditLogs },
  ] = await Promise.all([
    supabase.from("organizations").select("*").eq("id", profile.org_id).single(),
    supabase.from("branches").select("*").eq("org_id", profile.org_id).order("name"),
    supabase.from("locations").select("*, branches(name)").eq("org_id", profile.org_id).order("name"),
    supabase.from("shifts").select("*").eq("org_id", profile.org_id).order("name"),
    supabase.from("holidays").select("*").eq("org_id", profile.org_id).order("holiday_date"),
    supabase.from("policies_announcements").select("*").eq("org_id", profile.org_id).order("published_at", { ascending: false }),
    supabase.from("kiosk_devices").select("*, branches(name), locations(name)").eq("org_id", profile.org_id).order("name"),
    supabase
      .from("approval_delegations")
      .select("*, delegator:profiles!approval_delegations_delegator_id_fkey(full_name), delegate:profiles!approval_delegations_delegate_id_fkey(full_name)")
      .eq("org_id", profile.org_id)
      .order("start_date", { ascending: false }),
    supabase
      .from("profiles")
      .select("id, full_name, role")
      .eq("org_id", profile.org_id)
      .eq("account_status", "active")
      .in("role", ["super_admin", "admin", "hr_admin", "branch_admin", "manager"]),
    supabase
      .from("audit_logs")
      .select("*, actor:profiles!audit_logs_actor_id_fkey(full_name), target:profiles!audit_logs_target_user_id_fkey(full_name)")
      .eq("org_id", profile.org_id)
      .order("created_at", { ascending: false })
      .limit(100),
  ]);

  return (
    <SettingsClient
      adminProfile={profile}
      org={org}
      branches={branches ?? []}
      locations={locations ?? []}
      shifts={shifts ?? []}
      holidays={holidays ?? []}
      policies={policies ?? []}
      kiosks={kiosks ?? []}
      delegations={delegations ?? []}
      managers={managers ?? []}
      auditLogs={auditLogs ?? []}
    />
  );
}
