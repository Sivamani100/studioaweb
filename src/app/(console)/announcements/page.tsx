import { requireConsoleSession } from "@/lib/auth";
import { AnnouncementsClient } from "@/components/AnnouncementsClient";

export default async function AnnouncementsPage() {
  const { supabase, profile } = await requireConsoleSession();
  const [{ data: policies }, { data: branches }, { data: acks }] = await Promise.all([
    supabase
      .from("policies_announcements")
      .select("*, branches(name)")
      .eq("org_id", profile.org_id)
      .order("published_at", { ascending: false }),
    supabase.from("branches").select("id, name").eq("org_id", profile.org_id),
    supabase.from("policy_acknowledgements").select("policy_id, accepted_at").eq("org_id", profile.org_id),
  ]);

  return <AnnouncementsClient adminProfile={profile} policies={policies ?? []} branches={branches ?? []} acks={acks ?? []} />;
}
