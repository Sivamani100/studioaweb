import Link from "next/link";
import { requireConsoleSession } from "@/lib/auth";
import { parseAttendanceModes } from "@/lib/attendance-modes";
import { todayIstDate } from "@/lib/time";
import { QrScannerClient } from "@/components/QrScannerClient";
import { Button, EmptyState } from "@/components/ui";

export const dynamic = "force-dynamic";

export default async function QrScanPage() {
  const { supabase, profile } = await requireConsoleSession();
  const today = todayIstDate();

  const [{ data: org }, { data: locations }, { data: qrEvents }] = await Promise.all([
    supabase.from("organizations").select("attendance_modes").eq("id", profile.org_id).maybeSingle(),
    supabase
      .from("locations")
      .select("id, name, branch_id")
      .eq("org_id", profile.org_id)
      .eq("is_active", true)
      .order("name"),
    supabase
      .from("attendance_events")
      .select("id, user_id, event_type, source, recorded_at, profiles!attendance_events_user_id_fkey(full_name, employee_code)")
      .eq("org_id", profile.org_id)
      .eq("work_date", today)
      .in("source", ["qr_scan", "office_qr"])
      .order("recorded_at", { ascending: false })
      .limit(30),
  ]);

  const modes = parseAttendanceModes(org?.attendance_modes);
  if (!modes.qr_scan && !modes.office_qr) {
    return (
      <EmptyState
        message="Both QR Badge Scan and Office Entrance QR modes are currently disabled by the Super Admin."
        action={
          <Link href="/settings">
            <Button size="sm" variant="secondary">Open Attendance Mode Settings</Button>
          </Link>
        }
      />
    );
  }

  return (
    <QrScannerClient
      locations={locations ?? []}
      initialQrEvents={qrEvents ?? []}
      attendanceModes={modes}
    />
  );
}
