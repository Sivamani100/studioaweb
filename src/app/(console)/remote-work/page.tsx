import { requireConsoleSession } from "@/lib/auth";
import { RemoteWorkClient } from "@/components/RemoteWorkClient";

export default async function RemoteWorkPage() {
  const { supabase, profile } = await requireConsoleSession();
  const { data: requests } = await supabase
    .from("remote_work_requests")
    .select("*, profiles!remote_work_requests_user_id_fkey(full_name, employee_code, branches(name))")
    .eq("org_id", profile.org_id)
    .order("created_at", { ascending: false });

  return <RemoteWorkClient adminProfile={profile} requests={requests ?? []} />;
}
