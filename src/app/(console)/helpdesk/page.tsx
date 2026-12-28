import { requireConsoleSession } from "@/lib/auth";
import { HelpdeskClient } from "@/components/HelpdeskClient";

export default async function HelpdeskPage() {
  const { supabase, profile } = await requireConsoleSession();
  const [{ data: tickets }, { data: docs }, { data: staff }] = await Promise.all([
    supabase
      .from("helpdesk_tickets")
      .select("*, requester:profiles!helpdesk_tickets_user_id_fkey(full_name, employee_code), assignee:profiles!helpdesk_tickets_assigned_to_fkey(full_name)")
      .eq("org_id", profile.org_id)
      .order("created_at", { ascending: false }),
    supabase
      .from("employee_documents")
      .select("*, profiles!employee_documents_user_id_fkey(full_name, employee_code)")
      .eq("org_id", profile.org_id)
      .order("created_at", { ascending: false }),
    supabase
      .from("profiles")
      .select("id, full_name")
      .eq("org_id", profile.org_id)
      .in("role", ["super_admin", "admin", "hr_admin", "branch_admin"]),
  ]);

  return <HelpdeskClient adminProfile={profile} tickets={tickets ?? []} docs={docs ?? []} admins={staff ?? []} />;
}
