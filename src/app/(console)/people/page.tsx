import { requireConsoleSession } from "@/lib/auth";
import { PeopleManager } from "@/components/PeopleManager";

export default async function PeoplePage() {
  const { supabase, profile } = await requireConsoleSession();

  const [
    { data: people },
    { data: branches },
    { data: departments },
    { data: teams },
    { data: designations },
    { data: locations },
    { data: empLocations },
  ] = await Promise.all([
    supabase
      .from("profiles")
      .select("*, branches(name), departments(name), teams(name), designations(name)")
      .eq("org_id", profile.org_id)
      .order("full_name"),
    supabase.from("branches").select("id, name, code").eq("org_id", profile.org_id).order("name"),
    supabase.from("departments").select("id, name, code").eq("org_id", profile.org_id).order("name"),
    supabase.from("teams").select("id, name").eq("org_id", profile.org_id).order("name"),
    supabase.from("designations").select("id, name").eq("org_id", profile.org_id).order("level"),
    supabase.from("locations").select("id, name, branch_id").eq("org_id", profile.org_id).eq("is_active", true),
    supabase.from("employee_locations").select("user_id, location_id").eq("org_id", profile.org_id),
  ]);

  return (
    <PeopleManager
      adminProfile={profile}
      people={people ?? []}
      branches={branches ?? []}
      departments={departments ?? []}
      teams={teams ?? []}
      designations={designations ?? []}
      locations={locations ?? []}
      empLocations={empLocations ?? []}
    />
  );
}
