import Link from "next/link";
import { requireConsoleSession } from "@/lib/auth";
import { parseAttendanceModes } from "@/lib/attendance-modes";
import { formatIndianNumber, formatIstTime, todayIstDate } from "@/lib/time";
import {
  AlertTriangle,
  Award,
  Briefcase,
  CalendarOff,
  CheckCircle2,
  Clock,
  Inbox,
  UserX,
  Users,
} from "lucide-react";
import {
  ActionCard,
  Avatar,
  Badge,
  Button,
  ListRow,
  ProgressBar,
  SectionCard,
  StatCard,
  TableCard,
  TrendChart,
} from "@/components/ui";

export default async function DashboardPage() {
  const { supabase, profile } = await requireConsoleSession();
  const today = todayIstDate();
  const yesterday = new Date(new Date(`${today}T00:00:00Z`).getTime() - 86400 * 1000).toISOString().slice(0, 10);
  const since14 = new Date(Date.now() - 13 * 86400 * 1000).toISOString().slice(0, 10);

  const [
    { data: org },
    { data: activeStaff },
    { data: todayDays },
    { data: yesterdayDays },
    { data: todayEvents },
    { data: trendRows },
    { data: last14Days },
    { data: departments },
    { count: pendingUsersCount },
    { count: pendingLeaveCount },
    { count: pendingCorrectionCount },
    { count: pendingRemoteCount },
    { data: recentEvents },
  ] = await Promise.all([
    supabase.from("organizations").select("attendance_modes").eq("id", profile.org_id).maybeSingle(),
    supabase
      .from("profiles")
      .select("id, full_name, employee_code, branch_id, department_id, branches(name), departments(name)")
      .eq("org_id", profile.org_id)
      .eq("account_status", "active"),
    supabase.from("attendance_days").select("user_id, status, late_minutes, worked_minutes").eq("org_id", profile.org_id).eq("work_date", today),
    supabase.from("attendance_days").select("user_id, status").eq("org_id", profile.org_id).eq("work_date", yesterday),
    supabase.from("attendance_events").select("user_id, source, event_type").eq("org_id", profile.org_id).eq("work_date", today),
    supabase.rpc("get_attendance_trend", { p_org_id: profile.org_id, p_days: 14, p_end_date: today }),
    supabase.from("attendance_days").select("user_id, status, worked_minutes").eq("org_id", profile.org_id).gte("work_date", since14),
    supabase.from("departments").select("id, name").eq("org_id", profile.org_id),
    supabase.from("profiles").select("*", { count: "exact", head: true }).eq("org_id", profile.org_id).eq("account_status", "pending"),
    supabase.from("leave_requests").select("*", { count: "exact", head: true }).eq("org_id", profile.org_id).eq("status", "pending"),
    supabase.from("attendance_correction_requests").select("*", { count: "exact", head: true }).eq("org_id", profile.org_id).eq("status", "pending"),
    supabase.from("remote_work_requests").select("*", { count: "exact", head: true }).eq("org_id", profile.org_id).eq("status", "pending"),
    supabase
      .from("attendance_events")
      .select("id, user_id, event_type, source, recorded_at, distance_meters, is_manual, profiles!attendance_events_user_id_fkey(full_name, employee_code), locations(name)")
      .eq("org_id", profile.org_id)
      .order("recorded_at", { ascending: false })
      .limit(8),
  ]);

  const attendanceModes = parseAttendanceModes(org?.attendance_modes);
  const staffList = activeStaff ?? [];
  const totalActive = staffList.length;
  const dayMap = new Map((todayDays ?? []).map((d) => [d.user_id, d]));

  let presentCount = 0;
  let lateCount = 0;
  let halfOrOpen = 0;
  let onLeaveOrAbsent = 0;
  let unmarkedCount = 0;

  for (const emp of staffList) {
    const d = dayMap.get(emp.id);
    if (!d) {
      unmarkedCount++;
      continue;
    }
    if (d.status === "present") presentCount++;
    else if (d.status === "late") lateCount++;
    else if (d.status === "half_day" || d.status === "incomplete") halfOrOpen++;
    else if (d.status === "on_leave" || d.status === "absent") onLeaveOrAbsent++;
  }

  const yMap = new Map((yesterdayDays ?? []).map((d) => [d.user_id, d]));
  let yPresent = 0;
  let yLateOrHalf = 0;
  let yLeaveOrAbsent = 0;
  for (const emp of staffList) {
    const yd = yMap.get(emp.id);
    if (!yd) continue;
    if (yd.status === "present") yPresent++;
    else if (yd.status === "late" || yd.status === "half_day" || yd.status === "incomplete") {
      yPresent++;
      yLateOrHalf++;
    } else if (yd.status === "on_leave" || yd.status === "absent") {
      yLeaveOrAbsent++;
    }
  }

  const checkedInToday = presentCount + lateCount + halfOrOpen;
  const checkedInDelta = checkedInToday - yPresent;
  const lateHalfTotal = lateCount + halfOrOpen;
  const lateHalfDelta = lateHalfTotal - yLateOrHalf;
  const leaveAbsentTotal = onLeaveOrAbsent + unmarkedCount;

  const trendList = trendRows ?? [];
  const trendTotals = trendList.reduce(
    (acc: { present: number; half: number; late: number; absent: number }, d: any) => ({
      present: acc.present + Number(d.present_count ?? 0),
      half: acc.half + Number(d.half_day_count ?? 0),
      late: acc.late + Number(d.late_count ?? 0),
      absent: acc.absent + Number(d.leave_or_absent_count ?? 0),
    }),
    { present: 0, half: 0, late: 0, absent: 0 }
  );

  let mobileCount = 0;
  let kioskCount = 0;
  let qrCount = 0;
  let officeQrCount = 0;
  let manualCount = 0;
  const seenCheckinUser = new Set<string>();
  for (const ev of todayEvents ?? []) {
    if (ev.event_type === "check_in" && !seenCheckinUser.has(ev.user_id)) {
      seenCheckinUser.add(ev.user_id);
      if (ev.source === "mobile") mobileCount++;
      else if (ev.source === "kiosk") kioskCount++;
      else if (ev.source === "qr_scan") qrCount++;
      else if (ev.source === "office_qr") officeQrCount++;
      else manualCount++;
    }
  }

  const deptStats = (departments ?? [])
    .map((dept) => {
      const members = staffList.filter((s) => s.department_id === dept.id);
      const memberIds = new Set(members.map((m) => m.id));
      const records = (last14Days ?? []).filter(
        (r) => memberIds.has(r.user_id) && r.status !== "holiday" && r.status !== "week_off"
      );
      const good = records.filter((r) => r.status === "present" || r.status === "late").length;
      const pct = records.length > 0 ? Math.round((good / records.length) * 100) : 0;
      return { name: dept.name, staffCount: members.length, pct };
    })
    .sort((a, b) => b.pct - a.pct);

  const byUser14 = new Map<string, { present: number; late: number; absent: number }>();
  for (const r of last14Days ?? []) {
    const s = byUser14.get(r.user_id) ?? { present: 0, late: 0, absent: 0 };
    if (r.status === "present") s.present++;
    if (r.status === "late") s.late++;
    if (r.status === "absent") s.absent++;
    byUser14.set(r.user_id, s);
  }

  const punctualityStars = staffList
    .filter((u: any) => {
      const s = byUser14.get(u.id);
      return s && s.present >= 5 && s.late === 0 && s.absent === 0;
    })
    .slice(0, 5);

  const followUps = staffList
    .map((u: any) => ({ ...u, ...(byUser14.get(u.id) ?? { present: 0, late: 0, absent: 0 }) }))
    .filter((u: any) => u.late + u.absent > 0)
    .sort((a: any, b: any) => b.late + b.absent - (a.late + a.absent))
    .slice(0, 5);

  const totalPendingApprovals = (pendingUsersCount ?? 0) + (pendingLeaveCount ?? 0) + (pendingCorrectionCount ?? 0);

  return (
    <div className="space-y-6">
      {/* Row 1: Needs Attention */}
      <section aria-label="Needs Attention" className="space-y-2.5">
        <div className="text-[0.75rem] font-medium uppercase tracking-[0.04em] text-[var(--text-muted)]">
          Needs Attention
        </div>
        <div className="grid-4-2-1">
          <ActionCard
            href="/approvals"
            icon={Inbox}
            title="Pending Approvals"
            description={`${formatIndianNumber(totalPendingApprovals)} awaiting decision`}
            attention={totalPendingApprovals > 0}
          />
          <ActionCard
            href="/attendance"
            icon={Clock}
            title="Unmarked Staff Today"
            description={
              unmarkedCount > 0
                ? `${formatIndianNumber(unmarkedCount)} not marked yet`
                : "All active staff marked"
            }
            attention={unmarkedCount > 0}
          />
          <ActionCard
            href="/attendance"
            icon={AlertTriangle}
            title="Late & Open Shifts"
            description={`${formatIndianNumber(lateCount)} late · ${formatIndianNumber(halfOrOpen)} half or open`}
            attention={lateHalfTotal > 0}
          />
          <ActionCard
            href="/remote-work"
            icon={Briefcase}
            title="WFH & Field Requests"
            description={`${formatIndianNumber(pendingRemoteCount ?? 0)} pending review`}
            attention={(pendingRemoteCount ?? 0) > 0}
          />
        </div>
      </section>

      {/* Row 2: Today's Numbers (equal structure + yesterday comparison) */}
      <div className="grid-4-2-1">
        <StatCard
          label="Checked In Today"
          value={`${formatIndianNumber(checkedInToday)} / ${formatIndianNumber(totalActive)}`}
          detail={`${checkedInDelta >= 0 ? "+" : ""}${formatIndianNumber(checkedInDelta)} vs yesterday (${formatIndianNumber(yPresent)})`}
          icon={CheckCircle2}
        />
        <StatCard
          label="Active Workforce"
          value={formatIndianNumber(totalActive)}
          detail={`${formatIndianNumber(pendingUsersCount ?? 0)} new registrations waiting`}
          icon={Users}
        />
        <StatCard
          label="Late & Half Day"
          value={formatIndianNumber(lateHalfTotal)}
          detail={`${lateHalfDelta >= 0 ? "+" : ""}${formatIndianNumber(lateHalfDelta)} vs yesterday (${formatIndianNumber(yLateOrHalf)})`}
          icon={AlertTriangle}
          accentDetail={lateHalfTotal > 0}
        />
        <StatCard
          label="Leave, Absent & Unmarked"
          value={formatIndianNumber(leaveAbsentTotal)}
          detail={`${formatIndianNumber(onLeaveOrAbsent)} leave/absent · ${formatIndianNumber(unmarkedCount)} unmarked (${formatIndianNumber(yLeaveOrAbsent)} yday)`}
          icon={CalendarOff}
          accentDetail={leaveAbsentTotal > 0}
        />
      </div>

      {/* Row 3: 14-Day Attendance Trend Chart + Right Panels */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 items-start">
        <SectionCard
          title="14-Day Attendance Trend"
          subtitle="Daily presence, late arrivals, and absences"
          className="xl:col-span-2"
          contentClassName="flex flex-col gap-5"
        >
          <TrendChart data={trendList} />

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4 pt-4 sm:pt-5 border-t border-[var(--border)]">
            <div className="space-y-1">
              <div className="flex items-center gap-1.5 text-[0.8125rem] text-[var(--muted)]">
                <span className="h-2.5 w-2.5 rounded-[2px] bg-[#1D4ED8] shrink-0" />
                <span>Present</span>
              </div>
              <div className="text-[1.25rem] font-semibold text-[var(--text)] tabular-nums">
                {formatIndianNumber(trendTotals.present)}
              </div>
            </div>
            <div className="space-y-1">
              <div className="flex items-center gap-1.5 text-[0.8125rem] text-[var(--muted)]">
                <span className="h-2.5 w-2.5 rounded-[2px] bg-[#93C5FD] shrink-0" />
                <span>Half Day</span>
              </div>
              <div className="text-[1.25rem] font-semibold text-[var(--text)] tabular-nums">
                {formatIndianNumber(trendTotals.half)}
              </div>
            </div>
            <div className="space-y-1">
              <div className="flex items-center gap-1.5 text-[0.8125rem] text-[var(--muted)]">
                <span className="h-2.5 w-2.5 rounded-[2px] bg-[#F59E0B] shrink-0" />
                <span>Late</span>
              </div>
              <div className="text-[1.25rem] font-semibold text-[var(--text)] tabular-nums">
                {formatIndianNumber(trendTotals.late)}
              </div>
            </div>
            <div className="space-y-1">
              <div className="flex items-center gap-1.5 text-[0.8125rem] text-[var(--muted)]">
                <span className="h-2.5 w-2.5 rounded-[2px] bg-[#CBD5E1] shrink-0" />
                <span>Leave / Absent</span>
              </div>
              <div className="text-[1.25rem] font-semibold text-[var(--text)] tabular-nums">
                {formatIndianNumber(trendTotals.absent)}
              </div>
            </div>
          </div>
        </SectionCard>

        <div className="space-y-6">
          <SectionCard title="Department Attendance">
            <div className="space-y-4">
              {deptStats.map((d) => (
                <div key={d.name} className="space-y-1.5">
                  <div className="flex justify-between text-[0.875rem]">
                    <span className="font-medium text-[var(--text)]">{d.name}</span>
                    <span className="text-[var(--secondary)] tabular-nums">
                      {formatIndianNumber(d.staffCount)} staff ·{" "}
                      <span
                        className={
                          d.pct < 80
                            ? "font-semibold text-[var(--accent-text)]"
                            : "font-semibold text-[var(--text)]"
                        }
                      >
                        {d.pct}%
                      </span>
                    </span>
                  </div>
                  <ProgressBar value={d.pct} tone="auto" />
                </div>
              ))}
            </div>
          </SectionCard>

          <SectionCard title="Check-In Channels Today">
            {(attendanceModes.gps_face || mobileCount > 0) && (
              <ListRow label="Mobile App (GPS + Face)" value={formatIndianNumber(mobileCount)} dotColor="#1D4ED8" />
            )}
            {(attendanceModes.kiosk || kioskCount > 0) && (
              <ListRow label="Gate Kiosk Tablet" value={formatIndianNumber(kioskCount)} dotColor="#3B82F6" />
            )}
            {(attendanceModes.qr_scan || qrCount > 0) && (
              <ListRow label="Admin QR Scan" value={formatIndianNumber(qrCount)} dotColor="#93C5FD" />
            )}
            {(attendanceModes.office_qr || officeQrCount > 0) && (
              <ListRow label="Office Entrance QR" value={formatIndianNumber(officeQrCount)} dotColor="#60A5FA" />
            )}
            {(attendanceModes.manual || manualCount > 0) && (
              <ListRow label="Admin Roll-Call" value={formatIndianNumber(manualCount)} dotColor="#F59E0B" />
            )}
            <ListRow label="Not Marked Yet" value={formatIndianNumber(unmarkedCount)} dotColor="#CBD5E1" />
          </SectionCard>
        </div>
      </div>

      {/* Row 4: Punctuality & Follow-ups */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <SectionCard
          title={
            <span className="inline-flex items-center gap-2">
              <Award className="h-4 w-4 text-[var(--link)]" />
              Always On Time (14 Days)
            </span>
          }
        >
          {punctualityStars.length === 0 ? (
            <p className="text-[0.875rem] text-[var(--text-muted)]">No 14-day streaks yet.</p>
          ) : (
            <div>
              {punctualityStars.map((u: any) => (
                <ListRow
                  key={u.id}
                  label={
                    <Link href={`/people/${u.id}`} className="hover:text-[var(--link)] hover:underline">
                      <span className="font-medium text-[var(--text)]">{u.full_name}</span>{" "}
                      <span className="font-mono text-[0.75rem] text-[var(--text-muted)]">{u.employee_code}</span>
                    </Link>
                  }
                  value={<Badge variant="primary" showIcon>100% On Time</Badge>}
                />
              ))}
            </div>
          )}
        </SectionCard>

        <SectionCard
          title={
            <span className="inline-flex items-center gap-2">
              <UserX className="h-4 w-4 text-[var(--accent)]" />
              Late &amp; Absent Follow-Ups
            </span>
          }
        >
          {followUps.length === 0 ? (
            <p className="text-[0.875rem] text-[var(--text-muted)]">No late or absent records in the last 14 days.</p>
          ) : (
            <div>
              {followUps.map((u: any) => (
                <ListRow
                  key={u.id}
                  label={
                    <Link href={`/people/${u.id}`} className="hover:text-[var(--link)] hover:underline">
                      <span className="font-medium text-[var(--text)]">{u.full_name}</span>{" "}
                      <span className="text-[0.75rem] text-[var(--text-muted)]">· {u.branches?.name}</span>
                    </Link>
                  }
                  value={
                    <div className="flex items-center gap-1.5">
                      {u.late > 0 && <Badge variant="warning" showIcon>{formatIndianNumber(u.late)} late</Badge>}
                      {u.absent > 0 && <Badge variant="danger" showIcon>{formatIndianNumber(u.absent)} absent</Badge>}
                    </div>
                  }
                />
              ))}
            </div>
          )}
        </SectionCard>
      </div>

      {/* Row 5: Latest Events (Table on desktop, clean minimal cards on mobile) */}
      <div className="hidden md:block">
        <TableCard
          title="Latest Check-Ins & Check-Outs"
          action={
            <Link href="/attendance">
              <Button size="sm" variant="secondary">
                View All Today
              </Button>
            </Link>
          }
        >
          <table className="w-full text-left text-[0.875rem]">
            <thead className="h-[2.75rem] bg-[var(--surface-muted)] border-b border-[var(--border)] text-[0.75rem] font-medium uppercase tracking-[0.04em] text-[var(--text-muted)]">
              <tr>
                <th className="px-3.5 sm:px-5 py-3">Employee</th>
                <th className="px-3.5 sm:px-5 py-3 hidden sm:table-cell">Office</th>
                <th className="px-3.5 sm:px-5 py-3 hidden md:table-cell">Channel</th>
                <th className="px-3.5 sm:px-5 py-3">Event</th>
                <th className="px-3.5 sm:px-5 py-3 text-right">Time</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)] tabular-nums">
              {(recentEvents ?? []).map((ev: any) => (
                <tr key={ev.id} className="hover:bg-[var(--surface-subtle)]/70 transition-colors duration-150">
                  <td className="px-3.5 sm:px-5 py-3 sm:py-3.5">
                    <Link href={`/people/${ev.user_id}`} className="flex items-center gap-3 group">
                      <Avatar name={ev.profiles?.full_name || "Worker"} />
                      <div>
                        <div className="font-medium text-[var(--text)] group-hover:text-[var(--link)] group-hover:underline">
                          {ev.profiles?.full_name}
                        </div>
                        <div className="font-mono text-[0.75rem] text-[var(--text-muted)] mt-0.5">
                          {ev.profiles?.employee_code || "—"}
                        </div>
                      </div>
                    </Link>
                  </td>
                  <td className="px-5 py-3.5 text-[var(--secondary)] hidden sm:table-cell">{ev.locations?.name ?? "Office"}</td>
                  <td className="px-5 py-3.5 hidden md:table-cell">
                    <Badge variant="neutral">
                      {ev.source === "mobile"
                        ? "Mobile App"
                        : ev.source === "kiosk"
                        ? "Gate Kiosk"
                        : ev.source === "qr_scan"
                        ? "Staff QR"
                        : ev.source === "office_qr"
                        ? "Office QR"
                        : "Manual"}
                    </Badge>
                  </td>
                  <td className="px-5 py-3.5">
                    <Badge variant={ev.event_type === "check_in" ? "primary" : "muted"} showIcon>
                      {ev.event_type === "check_in" ? "Check In" : "Check Out"}
                    </Badge>
                  </td>
                  <td className="px-5 py-3.5 text-right text-[var(--secondary)]">{formatIstTime(ev.recorded_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableCard>
      </div>

      {/* Mobile minimal event feed */}
      <div className="md:hidden">
        <SectionCard
          title="Recent Activity"
          action={
            <Link href="/attendance" className="text-[0.8125rem] font-medium text-[var(--link)]">
              View All
            </Link>
          }
          contentClassName="divide-y divide-[var(--border)]"
        >
          {(recentEvents ?? []).slice(0, 6).map((ev: any) => (
            <Link
              key={ev.id}
              href={`/people/${ev.user_id}`}
              className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3 min-w-0">
                <Avatar name={ev.profiles?.full_name || "Worker"} className="h-8 w-8" />
                <div className="min-w-0">
                  <div className="text-[0.875rem] font-medium text-[var(--text)] truncate">
                    {ev.profiles?.full_name}
                  </div>
                  <div className="text-[0.75rem] text-[var(--text-muted)] tabular-nums">
                    {formatIstTime(ev.recorded_at)}
                  </div>
                </div>
              </div>
              <Badge variant={ev.event_type === "check_in" ? "primary" : "muted"}>
                {ev.event_type === "check_in" ? "In" : "Out"}
              </Badge>
            </Link>
          ))}
        </SectionCard>
      </div>
    </div>
  );
}
