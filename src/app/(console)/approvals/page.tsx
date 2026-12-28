import { requireConsoleSession } from "@/lib/auth";
import { ApprovalsInbox } from "@/components/ApprovalsInbox";

export const dynamic = "force-dynamic";

export default async function ApprovalsPage() {
  const { supabase, profile } = await requireConsoleSession();

  const [
    { data: pendingUsers, error: pendingUsersErr },
    { data: branches },
    { data: locations },
    { data: shifts },
    { data: leaveRequests, error: leaveErr },
    { data: corrections, error: correctionsErr },
    { data: reenrollments, error: reenrollErr },
    { data: photoRequests, error: photoErr },
  ] = await Promise.all([
    supabase
      .from("profiles")
      .select("*, face_enrollments!face_enrollments_user_id_fkey(*)")
      .eq("org_id", profile.org_id)
      .eq("account_status", "pending")
      .order("created_at", { ascending: true }),
    supabase.from("branches").select("id, name").eq("org_id", profile.org_id).eq("is_active", true),
    supabase.from("locations").select("id, name, branch_id").eq("org_id", profile.org_id).eq("is_active", true),
    supabase.from("shifts").select("id, name, shift_type").eq("org_id", profile.org_id).eq("is_active", true),
    supabase
      .from("leave_requests")
      .select("*, profiles!leave_requests_user_id_fkey(full_name, employee_code, team_id), leave_types(name, code)")
      .eq("org_id", profile.org_id)
      .eq("status", "pending")
      .order("created_at", { ascending: true }),
    supabase
      .from("attendance_correction_requests")
      .select("*, profiles!attendance_correction_requests_user_id_fkey(full_name, employee_code)")
      .eq("org_id", profile.org_id)
      .eq("status", "pending")
      .order("created_at", { ascending: true }),
    supabase
      .from("face_reenrollment_requests")
      .select(
        "*, profiles!face_reenrollment_requests_user_id_fkey(full_name, employee_code), face_enrollments!face_reenrollment_requests_enrollment_id_fkey(*)"
      )
      .eq("org_id", profile.org_id)
      .eq("status", "pending")
      .order("created_at", { ascending: true }),
    supabase
      .from("profile_photo_requests")
      .select("*, profiles!profile_photo_requests_user_id_fkey(full_name, employee_code)")
      .eq("org_id", profile.org_id)
      .eq("status", "pending")
      .order("created_at", { ascending: true }),
  ]);

  const queryErrors = [pendingUsersErr, leaveErr, correctionsErr, reenrollErr, photoErr]
    .filter(Boolean)
    .map((e) => e!.message);

  const facePaths = new Set<string>();
  for (const u of pendingUsers ?? []) {
    const list = Array.isArray(u.face_enrollments) ? u.face_enrollments : u.face_enrollments ? [u.face_enrollments] : [];
    const enrollment = [...list].sort(
      (a: any, b: any) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    )[0];
    if (enrollment) {
      for (const key of ["straight_photo_path", "left_photo_path", "right_photo_path"] as const) {
        if (enrollment[key]) facePaths.add(enrollment[key]);
      }
    }
  }
  for (const re of reenrollments ?? []) {
    const fe = re.face_enrollments;
    if (fe) {
      for (const key of ["straight_photo_path", "left_photo_path", "right_photo_path"] as const) {
        if (fe[key]) facePaths.add(fe[key]);
      }
    }
  }
  const photoPaths = Array.from(
    new Set((photoRequests ?? []).map((pr: any) => pr.photo_path).filter(Boolean) as string[])
  );

  const signedUrls: Record<string, string> = {};
  const [faceSigned, profileSigned] = await Promise.all([
    facePaths.size > 0
      ? supabase.storage.from("face-enrollments").createSignedUrls(Array.from(facePaths), 600)
      : Promise.resolve({ data: [] }),
    photoPaths.length > 0
      ? supabase.storage.from("profile-photos").createSignedUrls(photoPaths, 600)
      : Promise.resolve({ data: [] }),
  ]);

  for (const item of faceSigned.data ?? []) {
    if (item.path && item.signedUrl) signedUrls[item.path] = item.signedUrl;
  }
  for (const item of profileSigned.data ?? []) {
    if (item.path && item.signedUrl) signedUrls[item.path] = item.signedUrl;
  }

  return (
    <ApprovalsInbox
      adminProfile={profile}
      pendingUsers={pendingUsers ?? []}
      branches={branches ?? []}
      locations={locations ?? []}
      shifts={shifts ?? []}
      leaveRequests={leaveRequests ?? []}
      corrections={corrections ?? []}
      reenrollments={reenrollments ?? []}
      photoRequests={photoRequests ?? []}
      signedUrls={signedUrls}
      loadError={queryErrors.length > 0 ? queryErrors.join(" · ") : null}
    />
  );
}
