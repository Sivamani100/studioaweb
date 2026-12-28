"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { formatDisplayDate, formatIstDateTime } from "@/lib/time";
import { AlertTriangle, Check, X } from "lucide-react";
import {
  Badge,
  Button,
  EmptyState,
  ErrorState,
  Field,
  Input,
  SectionCard,
  SegmentedTabs,
  Select,
  useToast,
} from "@/components/ui";

export function ApprovalsInbox({
  adminProfile,
  pendingUsers,
  branches,
  locations,
  shifts,
  leaveRequests,
  corrections,
  reenrollments,
  photoRequests,
  signedUrls,
  loadError = null,
}: any) {
  const router = useRouter();
  const supabase = createClient();
  const { toast } = useToast();
  const initialTab =
    pendingUsers.length > 0
      ? "users"
      : leaveRequests.length > 0
      ? "leave"
      : corrections.length > 0
      ? "corrections"
      : photoRequests.length + reenrollments.length > 0
      ? "photos"
      : "users";
  const [tab, setTab] = useState<"users" | "leave" | "corrections" | "photos">(initialTab);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ type: "info" | "error"; text: string } | null>(null);
  const [, startTransition] = useTransition();

  const [usersList, setUsersList] = useState<any[]>(pendingUsers);
  const [leaveList, setLeaveList] = useState<any[]>(leaveRequests);
  const [correctionsList, setCorrectionsList] = useState<any[]>(corrections);
  const [photosList, setPhotosList] = useState<any[]>(photoRequests);
  const [reenrollList, setReenrollList] = useState<any[]>(reenrollments);

  useEffect(() => {
    setUsersList(pendingUsers);
    setLeaveList(leaveRequests);
    setCorrectionsList(corrections);
    setPhotosList(photoRequests);
    setReenrollList(reenrollments);
  }, [pendingUsers, leaveRequests, corrections, photoRequests, reenrollments]);

  useEffect(() => {
    if (!notice) return;
    toast({ message: notice.text, tone: notice.type === "error" ? "error" : "info" });
    setNotice(null);
  }, [notice, toast]);

  const [selectedBranch, setSelectedBranch] = useState<Record<string, string>>({});
  const [selectedLocation, setSelectedLocation] = useState<Record<string, string>>({});
  const [selectedShift, setSelectedShift] = useState<Record<string, string>>({});
  const [rejectReasons, setRejectReasons] = useState<Record<string, string>>({});
  const [overrideReasons, setOverrideReasons] = useState<Record<string, string>>({});

  async function approveUser(user: any) {
    const locId = selectedLocation[user.id] || locations[0]?.id;
    const branchId = selectedBranch[user.id] || user.branch_id || branches[0]?.id;
    const shiftId = selectedShift[user.id] || shifts[0]?.id;
    if (!locId) {
      setNotice({ type: "error", text: "Please assign an office location before approving." });
      return;
    }

    setBusyId(user.id);
    setNotice(null);
    try {
      const { error: profErr } = await supabase
        .from("profiles")
        .update({
          account_status: "active",
          branch_id: branchId || null,
          approved_by: adminProfile.id,
          approved_at: new Date().toISOString(),
          rejection_reason: null,
        })
        .eq("id", user.id);
      if (profErr) throw profErr;

      await supabase.from("employee_locations").upsert(
        {
          org_id: adminProfile.org_id,
          user_id: user.id,
          location_id: locId,
          is_primary: true,
          assigned_by: adminProfile.id,
        },
        { onConflict: "user_id,location_id" }
      );

      if (shiftId) {
        await supabase.from("shift_assignments").insert({
          org_id: adminProfile.org_id,
          scope_type: "person",
          target_user_id: user.id,
          shift_id: shiftId,
          effective_from: new Date().toISOString().slice(0, 10),
          assigned_by: adminProfile.id,
          notes: "Assigned when approved",
        });
      }

      const enrList = Array.isArray(user.face_enrollments)
        ? [...user.face_enrollments]
        : user.face_enrollments
        ? [user.face_enrollments]
        : [];
      enrList.sort((a: any, b: any) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
      const enrollment = enrList[0] ?? null;

      if (enrollment) {
        await supabase
          .from("face_enrollments")
          .update({ status: "superseded" })
          .eq("user_id", user.id)
          .eq("status", "active")
          .neq("id", enrollment.id);

        const { error: feErr } = await supabase
          .from("face_enrollments")
          .update({
            status: "active",
            reviewed_by: adminProfile.id,
            reviewed_at: new Date().toISOString(),
          })
          .eq("id", enrollment.id);
        if (feErr) throw feErr;
      }

      await supabase.from("audit_logs").insert({
        org_id: adminProfile.org_id,
        actor_id: adminProfile.id,
        target_user_id: user.id,
        action: "user.approve",
        entity_type: "profile",
        entity_id: user.id,
        new_values: { branch_id: branchId, location_id: locId, shift_id: shiftId },
      });

      setUsersList((prev) => prev.filter((item) => item.id !== user.id));
      setNotice({ type: "info", text: `${user.full_name} has been approved.` });
      startTransition(() => router.refresh());
    } catch (e: any) {
      setNotice({ type: "error", text: e.message ?? "Could not approve worker" });
    } finally {
      setBusyId(null);
    }
  }

  async function rejectUser(user: any) {
    const reason = (rejectReasons[user.id] ?? "").trim();
    if (!reason) {
      setNotice({ type: "error", text: "Please enter a short reason before rejecting." });
      return;
    }
    setBusyId(user.id);
    try {
      const { error } = await supabase
        .from("profiles")
        .update({ account_status: "rejected", rejection_reason: reason })
        .eq("id", user.id);
      if (error) throw error;

      const rejList = Array.isArray(user.face_enrollments)
        ? [...user.face_enrollments]
        : user.face_enrollments
        ? [user.face_enrollments]
        : [];
      rejList.sort((a: any, b: any) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
      const enrollment = rejList[0] ?? null;
      if (enrollment) {
        const { error: feErr } = await supabase
          .from("face_enrollments")
          .update({
            status: "rejected",
            reviewed_by: adminProfile.id,
            reviewed_at: new Date().toISOString(),
            rejection_reason: reason,
          })
          .eq("id", enrollment.id);
        if (feErr) throw feErr;
      }

      await supabase.from("audit_logs").insert({
        org_id: adminProfile.org_id,
        actor_id: adminProfile.id,
        target_user_id: user.id,
        action: "user.reject",
        entity_type: "profile",
        entity_id: user.id,
        reason,
      });

      setUsersList((prev) => prev.filter((item) => item.id !== user.id));
      setNotice({ type: "info", text: `Rejected ${user.full_name}.` });
      startTransition(() => router.refresh());
    } catch (e: any) {
      setNotice({ type: "error", text: e.message ?? "Could not reject worker" });
    } finally {
      setBusyId(null);
    }
  }

  async function reviewLeave(lr: any, decision: "approved" | "rejected") {
    setBusyId(lr.id);
    setNotice(null);
    try {
      let overridden = false;
      const overrideReason = (overrideReasons[lr.id] ?? "").trim();
      if (decision === "approved") {
        const { data: overlap } = await supabase.rpc("check_team_leave_overlap", {
          p_user_id: lr.user_id,
          p_start_date: lr.start_date,
          p_end_date: lr.end_date,
        });
        const conflict = overlap?.[0];
        if (conflict?.exceeds_limit) {
          overridden = true;
          if (!overrideReason) {
            setNotice({
              type: "error",
              text: `Team leave cap reached (${conflict.concurrent_approved_or_pending}/${conflict.max_concurrent_leave} in ${conflict.team_name}). Enter a reason to override.`,
            });
            setBusyId(null);
            return;
          }
        }
      }

      const { error } = await supabase
        .from("leave_requests")
        .update({
          status: decision,
          reviewed_by: adminProfile.id,
          reviewed_at: new Date().toISOString(),
          rejection_reason: decision === "rejected" ? rejectReasons[lr.id] || "Not approved" : null,
          team_limit_overridden: overridden,
          override_reason: overridden ? overrideReason : null,
        })
        .eq("id", lr.id);
      if (error) throw error;

      setLeaveList((prev) => prev.filter((item) => item.id !== lr.id));
      setNotice({ type: "info", text: `Leave ${decision} for ${lr.profiles?.full_name}.` });
      startTransition(() => router.refresh());
    } catch (e: any) {
      setNotice({ type: "error", text: e.message ?? "Failed to update leave" });
    } finally {
      setBusyId(null);
    }
  }

  async function reviewCorrection(corr: any, decision: "approved" | "rejected") {
    setBusyId(corr.id);
    setNotice(null);
    try {
      const { error } = await supabase
        .from("attendance_correction_requests")
        .update({
          status: decision,
          reviewed_by: adminProfile.id,
          reviewed_at: new Date().toISOString(),
          review_notes: rejectReasons[corr.id] || corr.reason,
        })
        .eq("id", corr.id);
      if (error) throw error;

      if (decision === "approved") {
        const checkIn = corr.requested_check_in_at ? new Date(corr.requested_check_in_at) : null;
        const checkOut = corr.requested_check_out_at ? new Date(corr.requested_check_out_at) : null;
        const workedMinutes =
          checkIn && checkOut ? Math.max(0, Math.round((checkOut.getTime() - checkIn.getTime()) / 60000)) : 480;

        await supabase.from("attendance_days").upsert(
          {
            org_id: adminProfile.org_id,
            user_id: corr.user_id,
            work_date: corr.work_date,
            first_check_in_at: checkIn?.toISOString() ?? null,
            last_check_out_at: checkOut?.toISOString() ?? null,
            worked_minutes: workedMinutes,
            status: workedMinutes >= 480 ? "present" : workedMinutes >= 240 ? "half_day" : "incomplete",
            is_manual: true,
            manual_reason: `Approved worker correction: ${corr.reason}`,
            last_updated_by: adminProfile.id,
          },
          { onConflict: "user_id,work_date" }
        );
      }

      setCorrectionsList((prev) => prev.filter((item) => item.id !== corr.id));
      setNotice({ type: "info", text: `Attendance correction ${decision}.` });
      startTransition(() => router.refresh());
    } catch (e: any) {
      setNotice({ type: "error", text: e.message ?? "Failed to update correction" });
    } finally {
      setBusyId(null);
    }
  }

  async function reviewPhoto(pr: any, decision: "approved" | "rejected") {
    setBusyId(pr.id);
    try {
      const { error } = await supabase
        .from("profile_photo_requests")
        .update({
          status: decision,
          reviewed_by: adminProfile.id,
          reviewed_at: new Date().toISOString(),
        })
        .eq("id", pr.id);
      if (error) throw error;
      if (decision === "approved") {
        await supabase.from("profiles").update({ profile_photo_path: pr.photo_path }).eq("id", pr.user_id);
      }
      setPhotosList((prev) => prev.filter((item) => item.id !== pr.id));
      setNotice({ type: "info", text: `Photo ${decision}.` });
      startTransition(() => router.refresh());
    } catch (e: any) {
      setNotice({ type: "error", text: e.message ?? "Could not update photo request" });
    } finally {
      setBusyId(null);
    }
  }

  async function reviewReenrollment(re: any, decision: "approved" | "rejected") {
    setBusyId(re.id);
    try {
      const { error } = await supabase
        .from("face_reenrollment_requests")
        .update({
          status: decision,
          reviewed_by: adminProfile.id,
          reviewed_at: new Date().toISOString(),
        })
        .eq("id", re.id);
      if (error) throw error;

      if (decision === "approved" && re.enrollment_id) {
        await supabase
          .from("face_enrollments")
          .update({ status: "superseded" })
          .eq("user_id", re.user_id)
          .eq("status", "active")
          .neq("id", re.enrollment_id);

        const { error: feErr } = await supabase
          .from("face_enrollments")
          .update({
            status: "active",
            reviewed_by: adminProfile.id,
            reviewed_at: new Date().toISOString(),
          })
          .eq("id", re.enrollment_id);
        if (feErr) throw feErr;
      }
      setReenrollList((prev) => prev.filter((item) => item.id !== re.id));
      setNotice({ type: "info", text: `Face re-enrollment ${decision}.` });
      startTransition(() => router.refresh());
    } catch (e: any) {
      setNotice({ type: "error", text: e.message ?? "Could not update face request" });
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-7">
      {loadError && <ErrorState message={`Failed to load some approvals: ${loadError}`} />}

      <SegmentedTabs
        value={tab}
        onChange={setTab}
        tabs={[
          { id: "users", label: "New Workers", count: usersList.length },
          { id: "leave", label: "Leave Requests", count: leaveList.length },
          { id: "corrections", label: "Attendance Fixes", count: correctionsList.length },
          { id: "photos", label: "Photo & Face Updates", count: photosList.length + reenrollList.length },
        ]}
      />

      {tab === "users" && (
        <div className="space-y-4">
          {usersList.length === 0 ? (
            <EmptyState message="No new worker registrations waiting for approval." />
          ) : (
            usersList.map((u: any) => {
              const enrList = Array.isArray(u.face_enrollments)
                ? u.face_enrollments
                : u.face_enrollments
                ? [u.face_enrollments]
                : [];
              const enr = [...enrList].sort(
                (a: any, b: any) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
              )[0] ?? null;
              const dupes = enr?.duplicate_warning_user_ids ?? [];
              return (
                <SectionCard key={u.id} contentClassName="space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="text-[0.875rem] font-semibold text-[var(--text)]">{u.full_name}</h3>
                        {dupes.length > 0 && (
                          <Badge variant="warning">
                            <AlertTriangle className="h-3.5 w-3.5 mr-1" /> Duplicate Face Warning
                          </Badge>
                        )}
                      </div>
                      <p className="text-[0.875rem] text-[var(--text-secondary)] mt-0.5">
                        {u.email} · {u.phone || "No phone"} ·{" "}
                        <span className="font-mono text-[0.75rem]">{u.employee_code || "Pending ID"}</span>
                      </p>
                      <p className="text-[0.75rem] text-[var(--text-muted)] mt-0.5">
                        Submitted {formatIstDateTime(u.created_at)}
                      </p>
                    </div>
                  </div>

                  {enr && (
                    <div>
                      <div className="text-[0.75rem] font-medium text-[var(--text-secondary)] mb-2">
                        Face Enrollment Captures
                      </div>
                      <div className="grid grid-cols-3 gap-3 max-w-xl">
                        {[
                          { label: "Straight", path: enr.straight_photo_path },
                          { label: "Slight Left", path: enr.left_photo_path },
                          { label: "Slight Right", path: enr.right_photo_path },
                        ].map((p) => (
                          <div key={p.label} className="rounded-[0.5rem] border border-[var(--border)] bg-[var(--surface-muted)] p-2 text-center">
                            {signedUrls[p.path] ? (
                              <img src={signedUrls[p.path]} alt={p.label} className="h-28 w-full object-cover rounded-[0.375rem]" />
                            ) : (
                              <div className="h-28 flex items-center justify-center text-[0.75rem] text-[var(--text-muted)]">
                                No photo
                              </div>
                            )}
                            <div className="mt-1.5 text-[0.75rem] font-medium text-[var(--text-secondary)]">{p.label}</div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <Field label="Office Branch">
                      <Select
                        value={selectedBranch[u.id] ?? u.branch_id ?? branches[0]?.id ?? ""}
                        onChange={(e) => setSelectedBranch({ ...selectedBranch, [u.id]: e.target.value })}
                      >
                        {branches.map((b: any) => (
                          <option key={b.id} value={b.id}>{b.name}</option>
                        ))}
                      </Select>
                    </Field>
                    <Field label="Check-In Location">
                      <Select
                        value={selectedLocation[u.id] ?? locations[0]?.id ?? ""}
                        onChange={(e) => setSelectedLocation({ ...selectedLocation, [u.id]: e.target.value })}
                      >
                        {locations.map((l: any) => (
                          <option key={l.id} value={l.id}>{l.name}</option>
                        ))}
                      </Select>
                    </Field>
                    <Field label="Work Shift">
                      <Select
                        value={selectedShift[u.id] ?? shifts[0]?.id ?? ""}
                        onChange={(e) => setSelectedShift({ ...selectedShift, [u.id]: e.target.value })}
                      >
                        {shifts.map((s: any) => (
                          <option key={s.id} value={s.id}>{s.name}</option>
                        ))}
                      </Select>
                    </Field>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    <Input
                      placeholder="Rejection reason if rejecting (e.g. Blurry photo)"
                      value={rejectReasons[u.id] ?? ""}
                      onChange={(e) => setRejectReasons({ ...rejectReasons, [u.id]: e.target.value })}
                      className="flex-1 min-w-[220px]"
                    />
                    <Button variant="danger" loading={busyId === u.id} onClick={() => rejectUser(u)}>
                      <X className="h-4 w-4" /> Reject
                    </Button>
                    <Button variant="primary" loading={busyId === u.id} onClick={() => approveUser(u)}>
                      <Check className="h-4 w-4" /> Approve Worker
                    </Button>
                  </div>
                </SectionCard>
              );
            })
          )}
        </div>
      )}

      {tab === "leave" && (
        <div className="space-y-4">
          {leaveList.length === 0 ? (
            <EmptyState message="No pending requests" />
          ) : (
            leaveList.map((lr: any) => (
              <SectionCard key={lr.id} contentClassName="space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="text-[0.875rem] font-semibold text-[var(--text)]">
                      {lr.profiles?.full_name} · {lr.leave_types?.name}
                    </div>
                    <div className="text-[0.75rem] text-[var(--secondary)] mt-0.5 tabular-nums">
                      {formatDisplayDate(lr.start_date)} to {formatDisplayDate(lr.end_date)} ({lr.working_days_count} day{Number(lr.working_days_count) === 1 ? "" : "s"})
                    </div>
                    <p className="text-[0.875rem] text-[var(--text)] mt-1.5">{lr.reason}</p>
                  </div>
                  <Badge variant="warning">Pending</Badge>
                </div>
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <Input
                    placeholder="Optional note (required if overriding team limit)"
                    value={overrideReasons[lr.id] ?? ""}
                    onChange={(e) => {
                      setOverrideReasons({ ...overrideReasons, [lr.id]: e.target.value });
                      setRejectReasons({ ...rejectReasons, [lr.id]: e.target.value });
                    }}
                    className="flex-1 min-w-[240px]"
                  />
                  <Button variant="danger" loading={busyId === lr.id} onClick={() => reviewLeave(lr, "rejected")}>
                    Reject
                  </Button>
                  <Button variant="primary" loading={busyId === lr.id} onClick={() => reviewLeave(lr, "approved")}>
                    Approve Leave
                  </Button>
                </div>
              </SectionCard>
            ))
          )}
        </div>
      )}

      {tab === "corrections" && (
        <div className="space-y-4">
          {correctionsList.length === 0 ? (
            <EmptyState message="No attendance correction requests waiting." />
          ) : (
            correctionsList.map((c: any) => (
              <SectionCard key={c.id} contentClassName="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-[0.875rem] font-semibold text-[var(--text)]">
                      {c.profiles?.full_name} · {c.work_date}
                    </div>
                    <p className="text-[0.875rem] text-[var(--text-secondary)] mt-1">{c.reason}</p>
                    <div className="text-[0.75rem] text-[var(--text-muted)] mt-1 tabular-nums">
                      Requested In: {formatIstDateTime(c.requested_check_in_at)} | Out: {formatIstDateTime(c.requested_check_out_at)}
                    </div>
                  </div>
                  <Badge variant="warning">Pending</Badge>
                </div>
                <div className="flex justify-end gap-2">
                  <Button variant="danger" loading={busyId === c.id} onClick={() => reviewCorrection(c, "rejected")}>
                    Reject
                  </Button>
                  <Button variant="primary" loading={busyId === c.id} onClick={() => reviewCorrection(c, "approved")}>
                    Approve Correction
                  </Button>
                </div>
              </SectionCard>
            ))
          )}
        </div>
      )}

      {tab === "photos" && (
        <div className="space-y-4">
          {photosList.length === 0 && reenrollList.length === 0 ? (
            <EmptyState message="No profile photo or face updates waiting." />
          ) : (
            <>
              {photosList.map((pr: any) => (
                <SectionCard key={pr.id}>
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                      {signedUrls[pr.photo_path] && (
                        <img src={signedUrls[pr.photo_path]} alt="Profile" className="h-12 w-12 rounded-full object-cover border border-[var(--border)]" />
                      )}
                      <div>
                        <div className="text-[0.875rem] font-semibold text-[var(--text)]">{pr.profiles?.full_name}</div>
                        <div className="text-[0.75rem] text-[var(--text-muted)]">New profile photo upload</div>
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <Button variant="danger" loading={busyId === pr.id} onClick={() => reviewPhoto(pr, "rejected")}>
                        Reject
                      </Button>
                      <Button variant="primary" loading={busyId === pr.id} onClick={() => reviewPhoto(pr, "approved")}>
                        Approve
                      </Button>
                    </div>
                  </div>
                </SectionCard>
              ))}
              {reenrollList.map((re: any) => (
                <SectionCard key={re.id}>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="text-[0.875rem] font-semibold text-[var(--text)]">
                        {re.profiles?.full_name} ({re.profiles?.employee_code})
                      </div>
                      <div className="text-[0.75rem] text-[var(--text-muted)]">
                        Face re-enrollment request · {re.reason}
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <Button variant="danger" loading={busyId === re.id} onClick={() => reviewReenrollment(re, "rejected")}>
                        Reject
                      </Button>
                      <Button variant="primary" loading={busyId === re.id} onClick={() => reviewReenrollment(re, "approved")}>
                        Approve
                      </Button>
                    </div>
                  </div>
                </SectionCard>
              ))}
            </>
          )}
        </div>
      )}
    </div>
  );
}
