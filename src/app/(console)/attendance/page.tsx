import { requireConsoleSession } from "@/lib/auth";
import { parseAttendanceModes } from "@/lib/attendance-modes";
import { todayIstDate } from "@/lib/time";
import { AttendanceLogClient } from "@/components/AttendanceLogClient";

export default async function AttendancePage({
  searchParams,
}: {
  searchParams: Promise<{ date?: string }>;
}) {
  const { supabase, profile } = await requireConsoleSession();
  const params = await searchParams;
  const workDate = params.date ?? todayIstDate();

  const [{ data: org }, { data: days }, { data: events }, { data: staff }, { data: branches }, { data: departments }] =
    await Promise.all([
      supabase.from("organizations").select("attendance_modes").eq("id", profile.org_id).maybeSingle(),
      supabase
        .from("attendance_days")
        .select("*")
        .eq("org_id", profile.org_id)
        .eq("work_date", workDate),
      supabase
        .from("attendance_events")
        .select("id, user_id, event_type, source, recorded_at, distance_meters, face_match_score, capture_photo_path, is_manual, manual_reason")
        .eq("org_id", profile.org_id)
        .eq("work_date", workDate)
        .order("recorded_at", { ascending: false }),
      supabase
        .from("profiles")
        .select("id, full_name, employee_code, role, branch_id, department_id, branches(name), departments(name), designations(name)")
        .eq("org_id", profile.org_id)
        .eq("account_status", "active")
        .order("full_name"),
      supabase.from("branches").select("id, name").eq("org_id", profile.org_id).order("name"),
      supabase.from("departments").select("id, name").eq("org_id", profile.org_id).order("name"),
    ]);

  const capturePaths = Array.from(
    new Set((events ?? []).map((e: any) => e.capture_photo_path).filter(Boolean) as string[])
  );
  const signedCaptures: Record<string, string> = {};
  if (capturePaths.length > 0) {
    const { data } = await supabase.storage.from("attendance-captures").createSignedUrls(capturePaths, 600);
    for (const item of data ?? []) {
      if (item.path && item.signedUrl) signedCaptures[item.path] = item.signedUrl;
    }
  }

  return (
    <AttendanceLogClient
      adminProfile={profile}
      workDate={workDate}
      days={days ?? []}
      events={events ?? []}
      staff={staff ?? []}
      branches={branches ?? []}
      departments={departments ?? []}
      signedCaptures={signedCaptures}
      attendanceModes={parseAttendanceModes(org?.attendance_modes)}
    />
  );
}
