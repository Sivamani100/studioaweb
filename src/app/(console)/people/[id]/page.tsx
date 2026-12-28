import { notFound } from "next/navigation";
import { requireConsoleSession } from "@/lib/auth";
import { parseAttendanceModes } from "@/lib/attendance-modes";
import { PersonProfileClient } from "@/components/PersonProfileClient";

export default async function PersonProfilePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { supabase, profile } = await requireConsoleSession();

  const { data: person } = await supabase
    .from("profiles")
    .select("*, branches(id, name), departments(id, name), teams(id, name), designations(id, name)")
    .eq("org_id", profile.org_id)
    .eq("id", id)
    .maybeSingle();

  if (!person) {
    notFound();
  }

  const [
    { data: org },
    { data: manager },
    { data: branches },
    { data: departments },
    { data: teams },
    { data: designations },
    { data: locations },
    { data: shifts },
    { data: empLocations },
    { data: shiftAssignments },
    { data: attendanceDays },
    { data: attendanceEvents },
    { data: leaveBalances },
    { data: leaveRequests },
    { data: remoteWork },
    { data: overtime },
    { data: documents },
    { data: tickets },
    { data: faceEnrollments },
    { data: consents },
    { data: auditLogs },
  ] = await Promise.all([
    supabase.from("organizations").select("attendance_modes").eq("id", profile.org_id).maybeSingle(),
    person.manager_id
      ? supabase.from("profiles").select("id, full_name, employee_code").eq("id", person.manager_id).maybeSingle()
      : Promise.resolve({ data: null }),
    supabase.from("branches").select("id, name, code").eq("org_id", profile.org_id).order("name"),
    supabase.from("departments").select("id, name, code").eq("org_id", profile.org_id).order("name"),
    supabase.from("teams").select("id, name").eq("org_id", profile.org_id).order("name"),
    supabase.from("designations").select("id, name").eq("org_id", profile.org_id).order("level"),
    supabase.from("locations").select("id, name, address, radius_meters, branch_id").eq("org_id", profile.org_id).eq("is_active", true).order("name"),
    supabase.from("shifts").select("id, name, shift_type, start_time, end_time").eq("org_id", profile.org_id).order("name"),
    supabase
      .from("employee_locations")
      .select("id, location_id, is_primary, locations(id, name, address, radius_meters)")
      .eq("org_id", profile.org_id)
      .eq("user_id", id),
    supabase
      .from("shift_assignments")
      .select("*, shifts(id, name, shift_type, start_time, end_time)")
      .eq("org_id", profile.org_id)
      .eq("target_user_id", id)
      .order("effective_from", { ascending: false })
      .limit(10),
    supabase
      .from("attendance_days")
      .select("*")
      .eq("org_id", profile.org_id)
      .eq("user_id", id)
      .order("work_date", { ascending: false })
      .limit(60),
    supabase
      .from("attendance_events")
      .select("*, locations(name)")
      .eq("org_id", profile.org_id)
      .eq("user_id", id)
      .order("recorded_at", { ascending: false })
      .limit(30),
    supabase
      .from("leave_balances")
      .select("*, leave_types(name, code)")
      .eq("org_id", profile.org_id)
      .eq("user_id", id),
    supabase
      .from("leave_requests")
      .select("*, leave_types(name)")
      .eq("org_id", profile.org_id)
      .eq("user_id", id)
      .order("start_date", { ascending: false })
      .limit(20),
    supabase
      .from("remote_work_requests")
      .select("*")
      .eq("org_id", profile.org_id)
      .eq("user_id", id)
      .order("start_date", { ascending: false })
      .limit(20),
    supabase
      .from("overtime_compoff_requests")
      .select("*")
      .eq("org_id", profile.org_id)
      .eq("user_id", id)
      .order("work_date", { ascending: false })
      .limit(20),
    supabase
      .from("employee_documents")
      .select("*")
      .eq("org_id", profile.org_id)
      .eq("user_id", id)
      .order("created_at", { ascending: false }),
    supabase
      .from("helpdesk_tickets")
      .select("*")
      .eq("org_id", profile.org_id)
      .eq("user_id", id)
      .order("created_at", { ascending: false }),
    supabase
      .from("face_enrollments")
      .select("*")
      .eq("org_id", profile.org_id)
      .eq("user_id", id)
      .order("created_at", { ascending: false }),
    supabase
      .from("user_consents")
      .select("*")
      .eq("org_id", profile.org_id)
      .eq("user_id", id)
      .order("accepted_at", { ascending: false }),
    supabase
      .from("audit_logs")
      .select("*, actor:profiles!audit_logs_actor_id_fkey(full_name)")
      .eq("org_id", profile.org_id)
      .eq("target_user_id", id)
      .order("created_at", { ascending: false })
      .limit(25),
  ]);

  const signedUrls: Record<string, string> = {};
  const facePaths = Array.from(
    new Set(
      (faceEnrollments ?? [])
        .flatMap((fe: any) => [fe.straight_photo_path, fe.left_photo_path, fe.right_photo_path])
        .filter(Boolean) as string[]
    )
  );
  const capturePaths = Array.from(
    new Set((attendanceEvents ?? []).map((ev: any) => ev.capture_photo_path).filter(Boolean) as string[])
  );

  const [profileRes, faceRes, captureRes] = await Promise.all([
    person.profile_photo_path
      ? supabase.storage.from("profile-photos").createSignedUrl(person.profile_photo_path, 3600)
      : Promise.resolve({ data: null }),
    facePaths.length > 0
      ? supabase.storage.from("face-enrollments").createSignedUrls(facePaths, 3600)
      : Promise.resolve({ data: [] }),
    capturePaths.length > 0
      ? supabase.storage.from("attendance-captures").createSignedUrls(capturePaths, 3600)
      : Promise.resolve({ data: [] }),
  ]);

  if (person.profile_photo_path && profileRes.data?.signedUrl) {
    signedUrls[person.profile_photo_path] = profileRes.data.signedUrl;
  }
  for (const item of faceRes.data ?? []) {
    if (item.path && item.signedUrl) signedUrls[item.path] = item.signedUrl;
  }
  for (const item of captureRes.data ?? []) {
    if (item.path && item.signedUrl) signedUrls[item.path] = item.signedUrl;
  }

  return (
    <PersonProfileClient
      adminProfile={profile}
      attendanceModes={parseAttendanceModes(org?.attendance_modes)}
      person={person}
      manager={manager}
      branches={branches ?? []}
      departments={departments ?? []}
      teams={teams ?? []}
      designations={designations ?? []}
      locations={locations ?? []}
      shifts={shifts ?? []}
      empLocations={empLocations ?? []}
      shiftAssignments={shiftAssignments ?? []}
      attendanceDays={attendanceDays ?? []}
      attendanceEvents={attendanceEvents ?? []}
      leaveBalances={leaveBalances ?? []}
      leaveRequests={leaveRequests ?? []}
      remoteWork={remoteWork ?? []}
      overtime={overtime ?? []}
      documents={documents ?? []}
      tickets={tickets ?? []}
      faceEnrollments={faceEnrollments ?? []}
      consents={consents ?? []}
      auditLogs={auditLogs ?? []}
      signedUrls={signedUrls}
    />
  );
}
