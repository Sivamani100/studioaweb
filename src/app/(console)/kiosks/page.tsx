import Link from "next/link";
import { requireConsoleSession } from "@/lib/auth";
import { parseAttendanceModes } from "@/lib/attendance-modes";
import { KiosksClient } from "@/components/KiosksClient";
import { Button, EmptyState } from "@/components/ui";

export default async function KiosksPage() {
  const { supabase, profile } = await requireConsoleSession();
  const [{ data: org }, { data: kiosks }, { data: branches }, { data: locations }] = await Promise.all([
    supabase.from("organizations").select("attendance_modes").eq("id", profile.org_id).maybeSingle(),
    supabase.from("kiosk_devices").select("*, branches(name), locations(name)").eq("org_id", profile.org_id).order("name"),
    supabase.from("branches").select("id, name").eq("org_id", profile.org_id).order("name"),
    supabase.from("locations").select("id, name").eq("org_id", profile.org_id).eq("is_active", true).order("name"),
  ]);

  const modes = parseAttendanceModes(org?.attendance_modes);
  if (!modes.kiosk) {
    return (
      <EmptyState
        message="Gate Kiosk Tablet mode is currently disabled by the Super Admin."
        action={
          <Link href="/settings">
            <Button size="sm" variant="secondary">Open Attendance Mode Settings</Button>
          </Link>
        }
      />
    );
  }

  return <KiosksClient adminProfile={profile} kiosks={kiosks ?? []} branches={branches ?? []} locations={locations ?? []} />;
}
