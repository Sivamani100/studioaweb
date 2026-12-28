"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import QRCode from "qrcode";
import { createClient } from "@/lib/supabase/client";
import { DEFAULT_ATTENDANCE_MODES } from "@/lib/attendance-modes";
import { formatDisplayDate, formatIstDateTime, formatIstTime, formatMinutes } from "@/lib/time";
import {
  ArrowLeft,
  Building2,
  Camera,
  CheckCircle2,
  Download,
  Mail,
  Phone,
  QrCode,
  RefreshCw,
  ShieldCheck,
  UserCog,
} from "lucide-react";
import {
  Avatar,
  Badge,
  Button,
  ConfirmDialog,
  Dialog,
  EmptyState,
  ErrorState,
  Field,
  Input,
  ListRow,
  SectionCard,
  SegmentedTabs,
  Select,
  StatCard,
  TableCard,
  useToast,
} from "@/components/ui";

const ROLE_OPTIONS = [
  { value: "employee", label: "Worker" },
  { value: "manager", label: "Team Manager" },
  { value: "branch_admin", label: "Branch Manager" },
  { value: "hr_admin", label: "HR Manager" },
  { value: "auditor", label: "Report Viewer" },
  { value: "admin", label: "Admin" },
  { value: "super_admin", label: "Owner / Main Admin" },
];

const ROLE_LABELS = Object.fromEntries(ROLE_OPTIONS.map((r) => [r.value, r.label]));

const STATUS_LABELS: Record<string, string> = {
  active: "Active",
  pending: "Waiting Approval",
  rejected: "Rejected",
  deactivated: "Deactivated",
};

const DAY_STATUS_LABELS: Record<string, string> = {
  present: "Present",
  late: "Late",
  half_day: "Half Day",
  incomplete: "Incomplete",
  absent: "Absent",
  on_leave: "On Leave",
  holiday: "Holiday",
  week_off: "Week Off",
};

export function PersonProfileClient({
  adminProfile,
  attendanceModes = DEFAULT_ATTENDANCE_MODES,
  person,
  manager,
  branches,
  departments,
  teams,
  designations,
  locations,
  shifts,
  empLocations,
  shiftAssignments,
  attendanceDays,
  attendanceEvents,
  leaveBalances,
  leaveRequests,
  remoteWork,
  overtime,
  documents,
  tickets,
  faceEnrollments,
  consents,
  auditLogs,
  signedUrls,
}: any) {
  const router = useRouter();
  const supabase = createClient();
  const { toast } = useToast();

  const [tab, setTab] = useState<"overview" | "attendance" | "leave" | "photos" | "docs">("overview");
  const [editOpen, setEditOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ type: "info" | "error"; text: string } | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [qrToken, setQrToken] = useState<string>(person.qr_token ?? person.id);
  const [qrDataUrl, setQrDataUrl] = useState<string>("");
  const [regenConfirmOpen, setRegenConfirmOpen] = useState(false);
  const [, startTransition] = useTransition();

  useEffect(() => {
    setQrToken(person.qr_token ?? person.id);
  }, [person.qr_token, person.id]);

  useEffect(() => {
    if (!notice) return;
    toast({ message: notice.text, tone: notice.type === "error" ? "error" : "info" });
    setNotice(null);
  }, [notice, toast]);

  useEffect(() => {
    let active = true;
    const payload = `GWATT:v1:${qrToken}`;
    QRCode.toDataURL(payload, { width: 280, margin: 2, color: { dark: "#0F172A", light: "#FFFFFF" } })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [qrToken]);

  async function regenerateQrToken() {
    setRegenConfirmOpen(false);
    setSaving(true);
    const nextToken = `gw_${crypto.randomUUID().replace(/-/g, "")}`;
    const { error } = await supabase.from("profiles").update({ qr_token: nextToken }).eq("id", person.id);
    setSaving(false);
    if (error) {
      setNotice({ type: "error", text: error.message });
      return;
    }
    setQrToken(nextToken);
    toast({ message: `Issued a fresh QR badge for ${person.full_name}.`, tone: "success" });
    startTransition(() => router.refresh());
  }

  const primaryLocId = empLocations.find((e: any) => e.is_primary)?.location_id ?? empLocations[0]?.location_id ?? "";
  const activeShiftId = shiftAssignments[0]?.shift_id ?? "";

  const [form, setForm] = useState({
    full_name: person.full_name ?? "",
    phone: person.phone ?? "",
    emergency_contact_name: person.emergency_contact_name ?? "",
    emergency_contact_phone: person.emergency_contact_phone ?? "",
    employee_code: person.employee_code ?? "",
    joining_date: person.joining_date ?? "",
    role: person.role ?? "employee",
    account_status: person.account_status ?? "active",
    branch_id: person.branch_id ?? "",
    department_id: person.department_id ?? "",
    team_id: person.team_id ?? "",
    designation_id: person.designation_id ?? "",
    location_id: primaryLocId,
    shift_id: activeShiftId,
  });

  const stats = useMemo(() => {
    let present = 0;
    let late = 0;
    let half = 0;
    let absent = 0;
    let leave = 0;
    let totalMins = 0;
    let checkoutDays = 0;

    for (const d of attendanceDays) {
      if (d.status === "present") present++;
      else if (d.status === "late") late++;
      else if (d.status === "half_day") half++;
      else if (d.status === "absent") absent++;
      else if (d.status === "on_leave") leave++;

      if (d.worked_minutes && d.worked_minutes > 0) {
        totalMins += d.worked_minutes;
        checkoutDays++;
      }
    }

    const totalWorkDays = present + late + half + absent;
    const attendancePct = totalWorkDays > 0 ? Math.round(((present + late + half * 0.5) / totalWorkDays) * 100) : 0;
    const totalCheckIns = present + late + half;
    const onTimePct = totalCheckIns > 0 ? Math.round((present / totalCheckIns) * 100) : 0;
    const avgMinutes = checkoutDays > 0 ? Math.round(totalMins / checkoutDays) : 0;

    return { present, late, half, absent, leave, attendancePct, onTimePct, avgMinutes, totalDays: attendanceDays.length };
  }, [attendanceDays]);

  const activeFace = faceEnrollments.find((f: any) => f.status === "active") ?? faceEnrollments[0] ?? null;

  async function saveProfile(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setNotice(null);
    try {
      const { error } = await supabase
        .from("profiles")
        .update({
          full_name: form.full_name.trim(),
          phone: form.phone.trim() || null,
          emergency_contact_name: form.emergency_contact_name.trim() || null,
          emergency_contact_phone: form.emergency_contact_phone.trim() || null,
          employee_code: form.employee_code.trim() || null,
          joining_date: form.joining_date || null,
          role: form.role,
          account_status: form.account_status,
          branch_id: form.branch_id || null,
          department_id: form.department_id || null,
          team_id: form.team_id || null,
          designation_id: form.designation_id || null,
          deactivated_at: form.account_status === "deactivated" ? new Date().toISOString() : null,
        })
        .eq("id", person.id);

      if (error) throw error;

      if (form.location_id && form.location_id !== primaryLocId) {
        await supabase.from("employee_locations").upsert(
          {
            org_id: adminProfile.org_id,
            user_id: person.id,
            location_id: form.location_id,
            is_primary: true,
            assigned_by: adminProfile.id,
          },
          { onConflict: "user_id,location_id" }
        );
      }

      if (form.shift_id && form.shift_id !== activeShiftId) {
        await supabase.from("shift_assignments").insert({
          org_id: adminProfile.org_id,
          scope_type: "person",
          target_user_id: person.id,
          shift_id: form.shift_id,
          effective_from: new Date().toISOString().slice(0, 10),
          assigned_by: adminProfile.id,
          notes: "Updated from worker profile",
        });
      }

      await supabase.from("audit_logs").insert({
        org_id: adminProfile.org_id,
        actor_id: adminProfile.id,
        target_user_id: person.id,
        action: "user.update",
        entity_type: "profile",
        entity_id: person.id,
        new_values: { role: form.role, account_status: form.account_status, branch_id: form.branch_id },
      });

      setEditOpen(false);
      setNotice({ type: "info", text: "Saved worker profile changes." });
      startTransition(() => router.refresh());
    } catch (err: any) {
      setNotice({ type: "error", text: err.message ?? "Could not save worker details" });
    } finally {
      setSaving(false);
    }
  }

  async function resetFaceEnrollment() {
    if (!activeFace) return;
    setSaving(true);
    setNotice(null);
    try {
      await supabase.from("face_enrollments").update({ status: "superseded" }).eq("id", activeFace.id);
      await supabase.from("audit_logs").insert({
        org_id: adminProfile.org_id,
        actor_id: adminProfile.id,
        target_user_id: person.id,
        action: "face.reset",
        entity_type: "face_enrollment",
        entity_id: activeFace.id,
        reason: "Admin requested new face scan",
      });
      setNotice({ type: "info", text: "Face scan reset. Worker can re-enroll from the mobile app." });
      startTransition(() => router.refresh());
    } catch (err: any) {
      setNotice({ type: "error", text: err.message ?? "Could not reset face scan" });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-7">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <Link href="/people">
          <Button size="md" variant="secondary">
            <ArrowLeft className="h-4 w-4" /> Back to Staff Directory
          </Button>
        </Link>
        <Button size="md" variant="primary" onClick={() => setEditOpen(true)}>
          <UserCog className="h-4 w-4" /> Edit Worker Details
        </Button>
      </div>

      {/* Identity Header Card */}
      <SectionCard>
        <div className="flex flex-wrap items-center justify-between gap-5">
          <div className="flex items-center gap-4">
            <Avatar
              name={person.full_name}
              src={person.profile_photo_path ? signedUrls[person.profile_photo_path] : null}
              className="h-14 w-14 text-[1.125rem]"
            />
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-[1.125rem] font-semibold text-[var(--text)]">{person.full_name}</h2>
                <Badge variant="neutral">{ROLE_LABELS[person.role] ?? person.role}</Badge>
                <Badge variant={person.account_status === "active" ? "primary" : "warning"}>
                  {STATUS_LABELS[person.account_status] ?? person.account_status}
                </Badge>
              </div>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[0.75rem] text-[var(--text-secondary)]">
                <span className="font-mono font-medium text-[var(--text)]">{person.employee_code || "No ID"}</span>
                <span className="inline-flex items-center gap-1">
                  <Building2 className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                  {person.branches?.name || "No Office"}
                </span>
                <span>
                  {person.departments?.name || "No Dept"}
                  {person.teams?.name ? ` · ${person.teams.name}` : ""}
                </span>
                {person.designations?.name && <span>· {person.designations.name}</span>}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-4 text-[0.75rem] text-[var(--text-secondary)]">
            <span className="inline-flex items-center gap-1.5">
              <Mail className="h-4 w-4 text-[var(--text-muted)]" /> {person.email}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Phone className="h-4 w-4 text-[var(--text-muted)]" /> {person.phone || "No phone"}
            </span>
          </div>
        </div>
      </SectionCard>

      {/* Stat Cards */}
      <div className="grid-4-2-1">
        <StatCard
          label="Attendance (60 Days)"
          value={`${stats.attendancePct}%`}
          detail={`${stats.present + stats.late} full days · ${stats.half} half days`}
        />
        <StatCard
          label="On-Time Rate"
          value={`${stats.onTimePct}%`}
          detail={`${stats.present} on time · ${stats.late} late`}
        />
        <StatCard
          label="Average Daily Hours"
          value={formatMinutes(stats.avgMinutes)}
          detail={`Across ${stats.totalDays} logged days`}
        />
        <StatCard
          label="Absent & Leave"
          value={stats.absent + stats.leave}
          detail={`${stats.absent} absent · ${stats.leave} on leave`}
          accentDetail={stats.absent > 0}
        />
      </div>

      <SegmentedTabs
        value={tab}
        onChange={setTab}
        tabs={[
          { id: "overview", label: "Details & Office Info" },
          { id: "attendance", label: "Attendance History", count: attendanceDays.length },
          { id: "leave", label: "Leave & Remote", count: leaveRequests.length + remoteWork.length },
          { id: "photos", label: "Face Verification" },
          { id: "docs", label: "Documents & Audit", count: documents.length + tickets.length },
        ]}
      />

      {tab === "overview" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <SectionCard title="Personal & Employment Information">
            <ListRow label="Employee Code" value={<span className="font-mono">{person.employee_code || "—"}</span>} />
            <ListRow label="Joining Date" value={person.joining_date ? formatDisplayDate(person.joining_date) : "—"} />
            <ListRow label="Phone" value={person.phone || "—"} />
            <ListRow
              label="Preferred Language"
              value={person.preferred_language === "te" ? "Telugu" : person.preferred_language === "hi" ? "Hindi" : "English"}
            />
            <ListRow label="Emergency Contact" value={person.emergency_contact_name || "—"} />
            <ListRow label="Emergency Phone" value={person.emergency_contact_phone || "—"} />
            <ListRow label="Reporting Manager" value={manager ? `${manager.full_name} (${manager.employee_code || ""})` : "Not Set"} />
            <ListRow label="Approved At" value={person.approved_at ? formatIstDateTime(person.approved_at) : "—"} />
          </SectionCard>

          <div className="space-y-5">
            <SectionCard title="Assigned Check-In Offices">
              {empLocations.length === 0 ? (
                <p className="text-[0.75rem] text-[var(--text-muted)]">No office geofence assigned yet.</p>
              ) : (
                <div>
                  {empLocations.map((el: any) => (
                    <ListRow
                      key={el.id}
                      label={
                        <span>
                          <span className="font-medium text-[var(--text)]">{el.locations?.name}</span>{" "}
                          <span className="text-[0.75rem] text-[var(--text-muted)]">· {el.locations?.radius_meters}m</span>
                        </span>
                      }
                      value={el.is_primary ? <Badge variant="primary">Primary</Badge> : <Badge variant="muted">Assigned</Badge>}
                    />
                  ))}
                </div>
              )}
            </SectionCard>

            {attendanceModes.qr_scan && (
              <SectionCard
                title={
                  <span className="inline-flex items-center gap-2">
                    <QrCode className="h-4 w-4 text-[var(--link)]" />
                    Unique Attendance QR ID
                  </span>
                }
                subtitle="Scanned by Admin or Manager to mark daily attendance"
                action={
                  <div className="flex items-center gap-1.5">
                    {qrDataUrl && (
                      <a href={qrDataUrl} download={`${person.employee_code || person.full_name}-qr.png`}>
                        <Button size="sm" variant="secondary">
                          <Download className="h-3.5 w-3.5" /> Download
                        </Button>
                      </a>
                    )}
                    <Button size="sm" variant="secondary" loading={saving} onClick={() => setRegenConfirmOpen(true)}>
                      <RefreshCw className="h-3.5 w-3.5" /> Regenerate
                    </Button>
                  </div>
                }
              >
                <div className="flex flex-wrap items-center gap-4">
                  <div className="rounded-[0.75rem] border border-[var(--border)] bg-white p-2.5 shrink-0">
                    {qrDataUrl ? (
                      <img src={qrDataUrl} alt={`QR badge for ${person.full_name}`} className="h-28 w-28" />
                    ) : (
                      <div className="h-28 w-28 bg-[var(--surface-muted)] rounded-[0.5rem]" />
                    )}
                  </div>
                  <div className="space-y-1.5 min-w-0 flex-1">
                    <div className="text-[0.875rem] font-semibold text-[var(--text)]">{person.full_name}</div>
                    <div className="font-mono text-[0.75rem] text-[var(--secondary)]">
                      {person.employee_code || "No Code"} · {person.branches?.name || "Main Office"}
                    </div>
                    <div className="font-mono text-[0.75rem] text-[var(--text-muted)] truncate">
                      GWATT:v1:{qrToken}
                    </div>
                  </div>
                </div>
              </SectionCard>
            )}

            <SectionCard title="Work Shift & Consent">
              {shiftAssignments.length === 0 ? (
                <p className="text-[0.75rem] text-[var(--text-muted)] mb-3">Using branch or company default timing.</p>
              ) : (
                <div className="mb-3">
                  {shiftAssignments.slice(0, 3).map((sa: any) => (
                    <ListRow
                      key={sa.id}
                      label={
                        <span>
                          <span className="font-medium text-[var(--text)]">{sa.shifts?.name}</span>{" "}
                          <span className="text-[0.75rem] text-[var(--text-muted)]">
                            ({sa.shifts?.start_time} – {sa.shifts?.end_time})
                          </span>
                        </span>
                      }
                      value={<Badge variant="neutral">{sa.shifts?.shift_type}</Badge>}
                    />
                  ))}
                </div>
              )}
              <ListRow
                label={
                  <span className="inline-flex items-center gap-1.5">
                    <ShieldCheck className="h-4 w-4 text-[var(--primary)]" /> Face &amp; Location Consent
                  </span>
                }
                value={consents.length > 0 ? formatIstDateTime(consents[0].accepted_at) : "Not recorded"}
              />
            </SectionCard>
          </div>
        </div>
      )}

      {tab === "attendance" && (
        <div className="space-y-5">
          <TableCard title="Daily Attendance Log (Last 60 Days)">
            {attendanceDays.length === 0 ? (
              <div className="p-6 text-center text-[0.875rem] text-[var(--text-muted)]">No attendance days logged yet.</div>
            ) : (
              <table className="w-full text-left text-[0.875rem]">
                <thead className="h-[2.5rem] bg-[var(--surface-muted)] border-b border-[var(--border)] text-[0.75rem] font-medium uppercase tracking-[0.04em] text-[var(--text-muted)]">
                  <tr>
                    <th className="px-4">Date</th>
                    <th className="px-4">Status</th>
                    <th className="px-4">Check In</th>
                    <th className="px-4">Check Out</th>
                    <th className="px-4 text-right">Worked</th>
                    <th className="px-4">Notes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border)] tabular-nums">
                  {attendanceDays.map((d: any) => (
                    <tr key={d.id} className="h-[2.75rem] hover:bg-[var(--surface-subtle)]/70">
                      <td className="px-4 font-medium text-[var(--text)]">{formatDisplayDate(d.work_date)}</td>
                      <td className="px-4">
                        <Badge variant={d.status === "present" ? "primary" : d.status === "late" || d.status === "absent" ? "warning" : "muted"}>
                          {DAY_STATUS_LABELS[d.status] ?? d.status}
                        </Badge>
                      </td>
                      <td className="px-4 text-[var(--text-secondary)]">{formatIstTime(d.first_check_in_at)}</td>
                      <td className="px-4 text-[var(--text-secondary)]">{formatIstTime(d.last_check_out_at)}</td>
                      <td className="px-4 text-right font-medium text-[var(--text)]">{formatMinutes(d.worked_minutes)}</td>
                      <td className="px-4 text-[0.75rem] text-[var(--text-muted)]">
                        {d.is_manual ? `Manual: ${d.manual_reason || "Admin edit"}` : d.late_minutes > 0 ? `${d.late_minutes}m late` : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </TableCard>

          <TableCard title={`Check-In & Check-Out Events (${attendanceEvents.length})`}>
            <table className="w-full text-left text-[0.875rem]">
              <thead className="h-[2.5rem] bg-[var(--surface-muted)] border-b border-[var(--border)] text-[0.75rem] font-medium uppercase tracking-[0.04em] text-[var(--text-muted)]">
                <tr>
                  <th className="px-4">Timestamp</th>
                  <th className="px-4">Event</th>
                  <th className="px-4">Channel</th>
                  <th className="px-4">Office</th>
                  <th className="px-4 text-right">Capture</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)] tabular-nums">
                {attendanceEvents.map((ev: any) => (
                  <tr key={ev.id} className="h-[2.75rem] hover:bg-[var(--surface-subtle)]/70">
                    <td className="px-4 text-[var(--text-secondary)]">{formatIstDateTime(ev.recorded_at)}</td>
                    <td className="px-4">
                      <Badge variant={ev.event_type === "check_in" ? "primary" : "muted"}>
                        {ev.event_type === "check_in" ? "Check In" : "Check Out"}
                      </Badge>
                    </td>
                    <td className="px-4">
                      <Badge variant="neutral">
                        {ev.source === "mobile"
                          ? "Mobile App"
                          : ev.source === "kiosk"
                          ? "Gate Kiosk"
                          : ev.source === "qr_scan"
                          ? "QR Scan"
                          : "Manual"}
                      </Badge>
                    </td>
                    <td className="px-4 text-[var(--text-secondary)]">{ev.locations?.name || "—"}</td>
                    <td className="px-4 text-right">
                      {ev.capture_photo_path && signedUrls[ev.capture_photo_path] ? (
                        <Button size="sm" variant="secondary" onClick={() => setPreviewUrl(signedUrls[ev.capture_photo_path])}>
                          <Camera className="h-3.5 w-3.5" /> View
                        </Button>
                      ) : (
                        <span className="text-[0.75rem] text-[var(--text-muted)]">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TableCard>
        </div>
      )}

      {tab === "leave" && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3">
            {leaveBalances.map((lb: any) => {
              const used = Number(lb.used_approved ?? 0);
              const pending = Number(lb.pending_reserved ?? 0);
              const avail =
                lb.available_balance !== undefined && lb.available_balance !== null
                  ? Number(lb.available_balance)
                  : Number(lb.credited ?? 0) + Number(lb.carried_forward ?? 0) + Number(lb.adjustments ?? 0) - used;
              return (
                <StatCard
                  key={lb.id}
                  label={lb.leave_types?.name || "Leave"}
                  value={avail}
                  detail={`Used: ${used} · Pending: ${pending}`}
                />
              );
            })}
          </div>

          <SectionCard title={`Leave Requests (${leaveRequests.length})`}>
            {leaveRequests.length === 0 ? (
              <p className="text-[0.75rem] text-[var(--text-muted)]">No leave requests recorded.</p>
            ) : (
              <div>
                {leaveRequests.map((lr: any) => (
                  <ListRow
                    key={lr.id}
                    label={
                      <span>
                        <span className="font-medium text-[var(--text)]">{lr.leave_types?.name}</span> ·{" "}
                        {formatDisplayDate(lr.start_date)} to {formatDisplayDate(lr.end_date)} ({lr.working_days_count}d)
                      </span>
                    }
                    value={
                      <Badge variant={lr.status === "approved" ? "primary" : lr.status === "pending" ? "warning" : "muted"}>
                        {lr.status}
                      </Badge>
                    }
                  />
                ))}
              </div>
            )}
          </SectionCard>

          {(remoteWork.length > 0 || overtime.length > 0) && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              <SectionCard title={`WFH & Field Work (${remoteWork.length})`}>
                {remoteWork.map((r: any) => (
                  <ListRow
                    key={r.id}
                    label={`${r.request_type.toUpperCase()} · ${formatDisplayDate(r.start_date)}`}
                    value={<Badge variant={r.status === "approved" ? "primary" : "warning"}>{r.status}</Badge>}
                  />
                ))}
              </SectionCard>
              <SectionCard title={`Overtime & Comp-Off (${overtime.length})`}>
                {overtime.map((o: any) => (
                  <ListRow
                    key={o.id}
                    label={`${formatDisplayDate(o.work_date)} · ${(o.extra_minutes / 60).toFixed(1)}h`}
                    value={<Badge variant={o.status === "approved" ? "primary" : "warning"}>{o.status}</Badge>}
                  />
                ))}
              </SectionCard>
            </div>
          )}
        </div>
      )}

      {tab === "photos" && (
        <SectionCard
          title="Face Enrollment Captures"
          subtitle="Used exclusively for check-in face verification"
          action={
            activeFace && (
              <Button size="sm" variant="secondary" loading={saving} onClick={resetFaceEnrollment}>
                <RefreshCw className="h-3.5 w-3.5" /> Reset Face Enrollment
              </Button>
            )
          }
          contentClassName="space-y-4"
        >
          {!activeFace ? (
            <EmptyState message="This worker has not enrolled live face photos yet." />
          ) : (
            <>
              <div className="flex items-center gap-3">
                <Badge variant="primary">
                  <CheckCircle2 className="h-3.5 w-3.5 mr-1" /> Status: {activeFace.status}
                </Badge>
                <span className="text-[0.75rem] text-[var(--text-muted)]">
                  Uploaded {formatIstDateTime(activeFace.created_at)}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {[
                  { label: "Straight", path: activeFace.straight_photo_path },
                  { label: "Slight Left", path: activeFace.left_photo_path },
                  { label: "Slight Right", path: activeFace.right_photo_path },
                ].map((item) => (
                  <div key={item.label} className="rounded-[0.5rem] border border-[var(--border)] bg-[var(--surface-muted)] p-3 space-y-2">
                    <div className="text-[0.75rem] font-medium text-[var(--text)]">{item.label}</div>
                    {item.path && signedUrls[item.path] ? (
                      <img src={signedUrls[item.path]} alt={item.label} className="h-44 w-full rounded-[0.375rem] object-cover" />
                    ) : (
                      <div className="h-44 w-full rounded-[0.375rem] bg-[var(--surface)] border border-[var(--border)] flex items-center justify-center text-[0.75rem] text-[var(--text-muted)]">
                        Not uploaded
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </>
          )}
        </SectionCard>
      )}

      {tab === "docs" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <SectionCard title="Documents & Helpdesk">
            {documents.length === 0 && tickets.length === 0 ? (
              <p className="text-[0.75rem] text-[var(--text-muted)]">No uploaded documents or help requests.</p>
            ) : (
              <div>
                {documents.map((d: any) => (
                  <ListRow
                    key={d.id}
                    label={`${d.title} (${d.doc_type.replace("_", " ")})`}
                    value={<Badge variant={d.verification_status === "verified" ? "primary" : "warning"}>{d.verification_status}</Badge>}
                  />
                ))}
                {tickets.map((t: any) => (
                  <ListRow
                    key={t.id}
                    label={t.subject}
                    value={<Badge variant="neutral">{t.status}</Badge>}
                  />
                ))}
              </div>
            )}
          </SectionCard>

          <SectionCard title="Audit Log">
            {auditLogs.length === 0 ? (
              <p className="text-[0.75rem] text-[var(--text-muted)]">No audit events recorded for this worker.</p>
            ) : (
              <div>
                {auditLogs.map((log: any) => (
                  <ListRow
                    key={log.id}
                    label={
                      <span>
                        <span className="font-medium text-[var(--text)]">{log.action}</span> ·{" "}
                        <span className="text-[var(--text-muted)]">{log.actor?.full_name ?? "System"}</span>
                      </span>
                    }
                    value={<span className="text-[0.75rem] text-[var(--text-muted)]">{formatIstDateTime(log.created_at)}</span>}
                  />
                ))}
              </div>
            )}
          </SectionCard>
        </div>
      )}

      <Dialog
        open={editOpen}
        onClose={() => setEditOpen(false)}
        title={`Edit Worker: ${person.full_name}`}
        maxWidth="max-w-2xl"
        footer={
          <>
            <Button variant="secondary" onClick={() => setEditOpen(false)}>Cancel</Button>
            <Button loading={saving} onClick={saveProfile}>Save Changes</Button>
          </>
        }
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field label="Full Name">
            <Input required value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} />
          </Field>
          <Field label="Employee Code">
            <Input value={form.employee_code} onChange={(e) => setForm({ ...form, employee_code: e.target.value })} />
          </Field>
          <Field label="Phone">
            <Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
          </Field>
          <Field label="Joining Date">
            <Input type="date" value={form.joining_date} onChange={(e) => setForm({ ...form, joining_date: e.target.value })} />
          </Field>
          <Field label="Emergency Contact Name">
            <Input value={form.emergency_contact_name} onChange={(e) => setForm({ ...form, emergency_contact_name: e.target.value })} />
          </Field>
          <Field label="Emergency Contact Phone">
            <Input value={form.emergency_contact_phone} onChange={(e) => setForm({ ...form, emergency_contact_phone: e.target.value })} />
          </Field>
          <Field label="Role">
            <Select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
              {ROLE_OPTIONS.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
            </Select>
          </Field>
          <Field label="Account Status">
            <Select value={form.account_status} onChange={(e) => setForm({ ...form, account_status: e.target.value })}>
              <option value="active">Active</option>
              <option value="pending">Waiting Approval</option>
              <option value="rejected">Rejected</option>
              <option value="deactivated">Deactivated</option>
            </Select>
          </Field>
          <Field label="Office Branch">
            <Select value={form.branch_id} onChange={(e) => setForm({ ...form, branch_id: e.target.value })}>
              <option value="">Not Assigned</option>
              {branches.map((b: any) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </Select>
          </Field>
          <Field label="Department">
            <Select value={form.department_id} onChange={(e) => setForm({ ...form, department_id: e.target.value })}>
              <option value="">—</option>
              {departments.map((d: any) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </Select>
          </Field>
          <Field label="Team">
            <Select value={form.team_id} onChange={(e) => setForm({ ...form, team_id: e.target.value })}>
              <option value="">—</option>
              {teams.map((t: any) => <option key={t.id} value={t.id}>{t.name}</option>)}
            </Select>
          </Field>
          <Field label="Job Title">
            <Select value={form.designation_id} onChange={(e) => setForm({ ...form, designation_id: e.target.value })}>
              <option value="">—</option>
              {designations.map((d: any) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </Select>
          </Field>
          <Field label="Primary Check-In Location">
            <Select value={form.location_id} onChange={(e) => setForm({ ...form, location_id: e.target.value })}>
              <option value="">—</option>
              {locations.map((l: any) => <option key={l.id} value={l.id}>{l.name}</option>)}
            </Select>
          </Field>
          <Field label="Work Shift">
            <Select value={form.shift_id} onChange={(e) => setForm({ ...form, shift_id: e.target.value })}>
              <option value="">—</option>
              {shifts.map((s: any) => <option key={s.id} value={s.id}>{s.name} ({s.start_time}–{s.end_time})</option>)}
            </Select>
          </Field>
        </div>
      </Dialog>

      <Dialog
        open={Boolean(previewUrl)}
        onClose={() => setPreviewUrl(null)}
        title="Check-In Capture Photo"
        maxWidth="max-w-md"
        footer={<Button variant="secondary" onClick={() => setPreviewUrl(null)}>Close</Button>}
      >
        {previewUrl && <img src={previewUrl} alt="Attendance capture" className="w-full rounded-[0.5rem]" />}
      </Dialog>

      <ConfirmDialog
        open={regenConfirmOpen}
        onClose={() => setRegenConfirmOpen(false)}
        onConfirm={regenerateQrToken}
        loading={saving}
        title="Regenerate Employee QR Badge?"
        message={`Issuing a new QR code for ${person.full_name} will immediately invalidate any previously printed or saved QR badge.`}
        confirmLabel="Regenerate QR"
      />
    </div>
  );
}
