import { requireConsoleSession } from "@/lib/auth";
import { parseAttendanceModes } from "@/lib/attendance-modes";
import { AdminShell } from "@/components/AdminShell";

export default async function ConsoleLayout({ children }: { children: React.ReactNode }) {
  const { supabase, profile } = await requireConsoleSession();

  const [{ data: shellCounts }, { data: notifications }, { data: quickStaff }, { data: org }] = await Promise.all([
    supabase.rpc("get_console_shell_counts", { p_org_id: profile.org_id }),
    supabase.from("notifications").select("*").eq("user_id", profile.id).order("created_at", { ascending: false }).limit(8),
    supabase.from("profiles").select("id, full_name, employee_code, role").eq("org_id", profile.org_id).order("full_name").limit(30),
    supabase.from("organizations").select("attendance_modes").eq("id", profile.org_id).maybeSingle(),
  ]);

  const c = (shellCounts ?? {}) as Record<string, number>;
  const counts = {
    approvals: (c.pending_users ?? 0) + (c.pending_leaves ?? 0) + (c.pending_corrections ?? 0),
    staff: c.active_staff ?? 0,
    remote: c.pending_remote ?? 0,
    overtime: c.pending_overtime ?? 0,
    helpdesk: c.open_tickets ?? 0,
    policies: c.policies_count ?? 0,
  };
  const attendanceModes = parseAttendanceModes(org?.attendance_modes);

  return (
    <AdminShell
      profile={profile}
      counts={counts}
      notifications={notifications ?? []}
      quickStaff={quickStaff ?? []}
      attendanceModes={attendanceModes}
    >
      {children}
    </AdminShell>
  );
}
