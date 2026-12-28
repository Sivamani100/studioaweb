"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { DEFAULT_ATTENDANCE_MODES } from "@/lib/attendance-modes";
import { downloadCsv, formatDisplayDate, formatIndianNumber, formatIstTime, formatMinutes, todayIstDate } from "@/lib/time";
import {
  Calendar,
  Camera,
  Check,
  CheckCheck,
  ChevronLeft,
  ChevronRight,
  Download,
  MoreHorizontal,
  PenSquare,
  QrCode,
  Search,
  User,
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
  FilterChip,
  IconButton,
  Input,
  SectionCard,
  Select,
  TableCard,
  Textarea,
  useToast,
} from "@/components/ui";

const STATUS_LABELS: Record<string, string> = {
  present: "Present",
  late: "Late",
  half_day: "Half Day",
  incomplete: "Incomplete",
  absent: "Absent",
  on_leave: "On Leave",
  holiday: "Holiday",
  week_off: "Week Off",
};

export function AttendanceLogClient({
  adminProfile,
  workDate,
  days,
  events,
  staff,
  branches,
  departments,
  signedCaptures,
  attendanceModes = DEFAULT_ATTENDANCE_MODES,
}: any) {
  const router = useRouter();
  const supabase = createClient();
  const { toast } = useToast();

  const [selectedDate, setSelectedDate] = useState(workDate);
  const [pillFilter, setPillFilter] = useState<
    "all" | "unmarked" | "present" | "late" | "half_day" | "absent" | "on_leave"
  >("all");
  const [search, setSearch] = useState("");
  const [branchFilter, setBranchFilter] = useState("all");
  const [deptFilter, setDeptFilter] = useState("all");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);

  const [manualOpen, setManualOpen] = useState(false);
  const [manualUser, setManualUser] = useState(staff[0]?.id ?? "");
  const [manualStatus, setManualStatus] = useState("present");
  const [manualIn, setManualIn] = useState("09:30");
  const [manualOut, setManualOut] = useState("18:00");
  const [manualReason, setManualReason] = useState("");
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ type: "info" | "error"; text: string } | null>(null);
  const [optimisticDays, setOptimisticDays] = useState<Record<string, any>>({});
  const [bulkConfirm, setBulkConfirm] = useState<{ ids: string[]; reason: string } | null>(null);
  const [, startTransition] = useTransition();

  useEffect(() => {
    setSelectedDate(workDate);
    setOptimisticDays({});
    setSelectedIds([]);
  }, [workDate, days]);

  useEffect(() => {
    if (!notice) return;
    toast({ message: notice.text, tone: notice.type === "error" ? "error" : "info" });
    setNotice(null);
  }, [notice, toast]);

  const dayMap = useMemo(() => {
    const m = new Map<string, any>(days.map((d: any) => [d.user_id, d]));
    for (const [k, v] of Object.entries(optimisticDays)) {
      if (v === null) m.delete(k);
      else m.set(k, v);
    }
    return m;
  }, [days, optimisticDays]);

  const eventsByUser = useMemo(() => {
    const m = new Map<string, any[]>();
    for (const ev of events) {
      const list = m.get(ev.user_id) ?? [];
      list.push(ev);
      m.set(ev.user_id, list);
    }
    return m;
  }, [events]);

  const rows = useMemo(() => {
    return staff.map((emp: any) => ({
      emp,
      day: dayMap.get(emp.id) ?? null,
    }));
  }, [staff, dayMap]);

  const counts = useMemo(() => {
    let unmarked = 0,
      present = 0,
      late = 0,
      half = 0,
      absent = 0,
      leave = 0;
    for (const r of rows) {
      if (!r.day) unmarked++;
      else if (r.day.status === "present") present++;
      else if (r.day.status === "late") late++;
      else if (r.day.status === "half_day" || r.day.status === "incomplete") half++;
      else if (r.day.status === "absent") absent++;
      else if (r.day.status === "on_leave") leave++;
    }
    return { all: rows.length, unmarked, present, late, half, absent, leave };
  }, [rows]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter(({ emp, day }: any) => {
      if (branchFilter !== "all" && emp.branch_id !== branchFilter) return false;
      if (deptFilter !== "all" && emp.department_id !== deptFilter) return false;
      if (pillFilter === "unmarked" && day !== null) return false;
      if (pillFilter === "present" && day?.status !== "present") return false;
      if (pillFilter === "late" && day?.status !== "late") return false;
      if (pillFilter === "half_day" && !["half_day", "incomplete"].includes(day?.status)) return false;
      if (pillFilter === "absent" && day?.status !== "absent") return false;
      if (pillFilter === "on_leave" && day?.status !== "on_leave") return false;
      if (!q) return true;
      return (
        emp.full_name?.toLowerCase().includes(q) ||
        emp.employee_code?.toLowerCase().includes(q) ||
        emp.departments?.name?.toLowerCase().includes(q)
      );
    });
  }, [rows, pillFilter, search, branchFilter, deptFilter]);

  const hasAnyTimes = useMemo(
    () => filtered.some((r: any) => Boolean(r.day?.first_check_in_at)),
    [filtered]
  );

  function changeDate(nextDate: string) {
    if (!nextDate) return;
    setSelectedDate(nextDate);
    startTransition(() => router.push(`/attendance?date=${nextDate}`));
  }

  function shiftDate(deltaDays: number) {
    const dt = new Date(`${selectedDate}T00:00:00Z`);
    dt.setUTCDate(dt.getUTCDate() + deltaDays);
    changeDate(dt.toISOString().slice(0, 10));
  }

  function toggleSelectAll() {
    const visibleIds = filtered.map((r: any) => r.emp.id);
    if (visibleIds.every((id: string) => selectedIds.includes(id)) && visibleIds.length > 0) {
      setSelectedIds([]);
    } else {
      setSelectedIds(visibleIds);
    }
  }

  function toggleSelectOne(id: string) {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  async function undoQuickMark(empId: string, prevDay: any, empName: string) {
    setOptimisticDays((prev) => ({ ...prev, [empId]: prevDay ?? null }));
    if (prevDay) {
      await supabase.from("attendance_days").upsert(prevDay, { onConflict: "user_id,work_date" });
    } else {
      await supabase.from("attendance_days").delete().eq("user_id", empId).eq("work_date", selectedDate);
    }
    toast({ message: `Undid change for ${empName}.`, tone: "info" });
    startTransition(() => router.refresh());
  }

  async function quickMark(emp: any, status: "present" | "late" | "half_day" | "absent") {
    const empId = emp.id;
    setNotice(null);
    const inIso = status === "absent" ? null : new Date(`${selectedDate}T09:30:00+05:30`).toISOString();
    const outIso =
      status === "absent"
        ? null
        : new Date(`${selectedDate}T${status === "half_day" ? "14:00" : "18:00"}:00+05:30`).toISOString();
    const worked = status === "absent" ? 0 : status === "half_day" ? 270 : 510;

    const prevDay = dayMap.get(empId) ?? null;
    const optimisticRow = {
      org_id: adminProfile.org_id,
      user_id: empId,
      work_date: selectedDate,
      first_check_in_at: inIso,
      last_check_out_at: outIso,
      worked_minutes: worked,
      late_minutes: status === "late" ? 25 : 0,
      status,
      is_manual: true,
      manual_reason: `Marked ${status} by admin`,
      last_updated_by: adminProfile.id,
    };

    setOptimisticDays((prev) => ({ ...prev, [empId]: optimisticRow }));

    const { error } = await supabase
      .from("attendance_days")
      .upsert(optimisticRow, { onConflict: "user_id,work_date" });

    if (error) {
      setOptimisticDays((prev) => ({ ...prev, [empId]: prevDay }));
      setNotice({ type: "error", text: error.message });
      return;
    }

    toast({
      message: `${emp.full_name} marked ${STATUS_LABELS[status]}.`,
      tone: "success",
      onUndo: () => undoQuickMark(empId, prevDay, emp.full_name),
    });
    startTransition(() => router.refresh());
  }

  async function executeBulkPresent() {
    if (!bulkConfirm || bulkConfirm.ids.length === 0) return;
    const { ids: targetIds, reason } = bulkConfirm;
    setBulkConfirm(null);
    setBusyId("all");
    setNotice(null);
    const inIso = new Date(`${selectedDate}T09:30:00+05:30`).toISOString();
    const outIso = new Date(`${selectedDate}T18:00:00+05:30`).toISOString();

    const payloads = targetIds.map((uid) => ({
      org_id: adminProfile.org_id,
      user_id: uid,
      work_date: selectedDate,
      first_check_in_at: inIso,
      last_check_out_at: outIso,
      worked_minutes: 510,
      status: "present",
      is_manual: true,
      manual_reason: reason,
      last_updated_by: adminProfile.id,
    }));

    setOptimisticDays((prev) => {
      const next = { ...prev };
      for (const p of payloads) next[p.user_id] = p;
      return next;
    });
    setSelectedIds([]);

    const { error } = await supabase.from("attendance_days").upsert(payloads, { onConflict: "user_id,work_date" });
    setBusyId(null);
    if (error) {
      setOptimisticDays({});
      setNotice({ type: "error", text: error.message });
      return;
    }
    toast({
      message: `Marked ${formatIndianNumber(targetIds.length)} staff member(s) Present.`,
      tone: "success",
    });
    startTransition(() => router.refresh());
  }

  function openManualForWorker(empId: string, existingDay: any) {
    setManualUser(empId);
    setManualStatus(existingDay?.status ?? "present");
    setManualReason("");
    setManualOpen(true);
    setOpenMenuId(null);
  }

  async function saveManualAttendance() {
    if (!manualUser || !manualReason.trim()) {
      setNotice({ type: "error", text: "Please select a worker and enter a reason." });
      return;
    }
    const inIso = manualStatus === "absent" ? null : new Date(`${selectedDate}T${manualIn}:00+05:30`).toISOString();
    const outIso =
      manualStatus === "absent" || !manualOut
        ? null
        : new Date(`${selectedDate}T${manualOut}:00+05:30`).toISOString();
    const worked =
      inIso && outIso ? Math.max(0, Math.round((new Date(outIso).getTime() - new Date(inIso).getTime()) / 60000)) : 0;

    const payload = {
      org_id: adminProfile.org_id,
      user_id: manualUser,
      work_date: selectedDate,
      first_check_in_at: inIso,
      last_check_out_at: outIso,
      worked_minutes: worked,
      status: manualStatus,
      is_manual: true,
      manual_reason: manualReason.trim(),
      last_updated_by: adminProfile.id,
    };

    const prevDay = dayMap.get(manualUser) ?? null;
    setOptimisticDays((prev) => ({ ...prev, [manualUser]: payload }));
    setManualOpen(false);
    setManualReason("");

    const { error } = await supabase.from("attendance_days").upsert(payload, { onConflict: "user_id,work_date" });
    if (error) {
      setOptimisticDays((prev) => ({ ...prev, [manualUser]: prevDay }));
      setNotice({ type: "error", text: error.message });
      return;
    }
    toast({ message: "Attendance record saved.", tone: "success" });
    startTransition(() => router.refresh());
  }

  const allSelected = filtered.length > 0 && filtered.every((r: any) => selectedIds.includes(r.emp.id));
  const unmarkedIds = rows.filter((r: any) => !r.day).map((r: any) => r.emp.id);

  return (
    <div className="space-y-5 md:space-y-7 cq-region" onClick={() => setOpenMenuId(null)}>
      {/* Toolbar: compact stacked bar on mobile, existing single row on desktop */}
      <div className="flex flex-col md:flex-row md:flex-wrap md:items-center md:justify-between gap-3 md:gap-4">
        <div className="flex items-center justify-between md:justify-start gap-2">
          <div className="flex-1 md:flex-none inline-flex items-center h-[2.5rem] md:h-[2.25rem] rounded-[0.5rem] border border-[var(--border)] bg-[var(--surface)] overflow-hidden">
            <button
              type="button"
              onClick={() => shiftDate(-1)}
              title="Previous Day"
              aria-label="Previous Day"
              className="h-full px-3 md:px-2.5 text-[var(--secondary)] hover:bg-[var(--surface-muted)] cursor-pointer"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <label className="relative flex-1 md:flex-none justify-center h-full border-x border-[var(--border)] px-3 inline-flex items-center gap-2 text-[0.875rem] font-medium text-[var(--text)] cursor-pointer hover:bg-[var(--surface-muted)] tabular-nums">
              <Calendar className="h-3.5 w-3.5 text-[var(--text-muted)]" />
              <span>{formatDisplayDate(selectedDate)}</span>
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => changeDate(e.target.value)}
                aria-label="Select attendance date"
                className="absolute inset-0 opacity-0 cursor-pointer"
              />
            </label>
            <button
              type="button"
              onClick={() => shiftDate(1)}
              title="Next Day"
              aria-label="Next Day"
              className="h-full px-3 md:px-2.5 text-[var(--secondary)] hover:bg-[var(--surface-muted)] cursor-pointer"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
          {selectedDate !== todayIstDate() && (
            <Button size="md" variant="secondary" onClick={() => changeDate(todayIstDate())}>
              Today
            </Button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {attendanceModes.manual &&
            (selectedIds.length > 0 ? (
              <Button
                size="md"
                variant="primary"
                loading={busyId === "all"}
                className="flex-1 md:flex-none"
                onClick={() =>
                  setBulkConfirm({
                    ids: selectedIds,
                    reason: "Marked selected staff present",
                  })
                }
              >
                <CheckCheck className="h-4 w-4" /> Mark {formatIndianNumber(selectedIds.length)} Present
              </Button>
            ) : counts.unmarked > 0 ? (
              <Button
                size="md"
                variant="primary"
                loading={busyId === "all"}
                className="flex-1 md:flex-none"
                onClick={() =>
                  setBulkConfirm({
                    ids: unmarkedIds,
                    reason: "Marked all unmarked staff present",
                  })
                }
              >
                <CheckCheck className="h-4 w-4" /> Mark All Present
              </Button>
            ) : null)}

          {attendanceModes.qr_scan && (
            <Link href="/qr-scan" className="shrink-0">
              <Button size="md" variant="secondary">
                <QrCode className="h-4 w-4" /> <span className="hidden sm:inline">Scan QR</span>
              </Button>
            </Link>
          )}

          {attendanceModes.manual && (
            <Button size="md" variant="secondary" onClick={() => setManualOpen(true)} className="shrink-0">
              <PenSquare className="h-4 w-4" /> <span className="hidden sm:inline">Manual Entry</span>
            </Button>
          )}

          <Button
            size="md"
            variant="secondary"
            className="shrink-0"
            onClick={() =>
              downloadCsv(
                `attendance-${selectedDate}.csv`,
                ["Date", "Employee ID", "Name", "Branch", "Department", "Status", "In Time", "Out Time", "Hours Worked"],
                filtered.map(({ emp, day }: any) => [
                  formatDisplayDate(selectedDate),
                  emp.employee_code,
                  emp.full_name,
                  emp.branches?.name,
                  emp.departments?.name,
                  day ? STATUS_LABELS[day.status] ?? day.status : "Unmarked",
                  formatIstTime(day?.first_check_in_at),
                  formatIstTime(day?.last_check_out_at),
                  formatMinutes(day?.worked_minutes),
                ])
              )
            }
          >
            <Download className="h-4 w-4" /> <span className="hidden sm:inline">Export CSV</span>
          </Button>
        </div>
      </div>

      {!attendanceModes.manual && (
        <div className="rounded-[0.75rem] border border-[var(--border)] bg-[var(--surface-muted)] px-5 py-3 text-[0.875rem] text-[var(--secondary)]">
          Manual roll-call and quick-mark actions are currently turned off by the Super Admin in Settings.
        </div>
      )}

      {/* Filter Bar */}
      <SectionCard contentClassName="space-y-3 md:space-y-4">
        <div className="flex flex-nowrap overflow-x-auto pb-1 -mx-1 px-1 md:flex-wrap md:overflow-visible md:pb-0 md:mx-0 md:px-0 gap-2">
          <FilterChip label="All" count={counts.all} active={pillFilter === "all"} onClick={() => setPillFilter("all")} className="shrink-0" />
          <FilterChip label="Unmarked" count={counts.unmarked} active={pillFilter === "unmarked"} onClick={() => setPillFilter("unmarked")} className="shrink-0" />
          <FilterChip label="Present" count={counts.present} active={pillFilter === "present"} onClick={() => setPillFilter("present")} className="shrink-0" />
          <FilterChip label="Late" count={counts.late} active={pillFilter === "late"} onClick={() => setPillFilter("late")} className="shrink-0" />
          <FilterChip label="Half Day" count={counts.half} active={pillFilter === "half_day"} onClick={() => setPillFilter("half_day")} className="shrink-0" />
          <FilterChip label="Absent" count={counts.absent} active={pillFilter === "absent"} onClick={() => setPillFilter("absent")} className="shrink-0" />
          <FilterChip label="On Leave" count={counts.leave} active={pillFilter === "on_leave"} onClick={() => setPillFilter("on_leave")} className="shrink-0" />
        </div>

        <div className="grid grid-cols-2 md:grid-cols-12 gap-2.5 md:gap-3">
          <div className="col-span-2 md:col-span-6 relative">
            <Search className="h-4 w-4 text-[var(--text-muted)] absolute left-3 top-[0.625rem]" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, code, or department..."
              className="pl-9"
            />
          </div>
          <div className="col-span-1 md:col-span-3">
            <Select value={branchFilter} onChange={(e) => setBranchFilter(e.target.value)}>
              <option value="all">All Branches</option>
              {branches.map((b: any) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </Select>
          </div>
          <div className="col-span-1 md:col-span-3">
            <Select value={deptFilter} onChange={(e) => setDeptFilter(e.target.value)}>
              <option value="all">All Departments</option>
              {departments.map((d: any) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </Select>
          </div>
        </div>
      </SectionCard>

      {/* Roll-Call Table (Desktop) & Row Cards (Narrow) */}
      {filtered.length === 0 ? (
        <EmptyState
          message="No staff members match the selected filters."
          action={
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                setSearch("");
                setBranchFilter("all");
                setDeptFilter("all");
                setPillFilter("all");
              }}
            >
              Reset Filters
            </Button>
          }
        />
      ) : (
        <>
          <div className="hidden md:block">
            <TableCard>
              <table className="w-full text-left text-[0.875rem]">
                <thead className="h-[2.75rem] bg-[var(--surface-muted)] border-b border-[var(--border)] text-[0.75rem] font-medium uppercase tracking-[0.04em] text-[var(--text-muted)]">
                  <tr>
                    {attendanceModes.manual && (
                      <th className="pl-5 pr-2 w-11">
                        <input
                          type="checkbox"
                          checked={allSelected}
                          onChange={toggleSelectAll}
                          aria-label="Select all visible staff"
                          className="h-4 w-4 rounded-[0.25rem] accent-[var(--primary)] cursor-pointer"
                        />
                      </th>
                    )}
                    <th className="px-5 py-3">Staff Member</th>
                    <th className="px-5 py-3">Role &amp; Office</th>
                    <th className="px-5 py-3">{hasAnyTimes ? "Status / Time" : "Status"}</th>
                    <th className="px-5 py-3 text-right">{attendanceModes.manual ? "Quick Mark" : "Actions"}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border)] tabular-nums">
                  {filtered.map(({ emp, day }: any) => {
                    const empEvents = eventsByUser.get(emp.id) ?? [];
                    const cap = empEvents.find((e) => e.capture_photo_path);
                    const workedHrs = day?.worked_minutes ? (day.worked_minutes / 60).toFixed(1) : null;
                    const checked = selectedIds.includes(emp.id);

                    return (
                      <tr key={emp.id} className="hover:bg-[var(--surface-subtle)]/70 transition-colors duration-150">
                        {attendanceModes.manual && (
                          <td className="pl-5 pr-2 py-3.5">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleSelectOne(emp.id)}
                              aria-label={`Select ${emp.full_name}`}
                              className="h-4 w-4 rounded-[0.25rem] accent-[var(--primary)] cursor-pointer"
                            />
                          </td>
                        )}
                        <td className="px-5 py-3.5">
                          <Link href={`/people/${emp.id}`} className="flex items-center gap-3 group">
                            <Avatar name={emp.full_name} />
                            <div>
                              <div className="font-medium text-[var(--text)] group-hover:text-[var(--link)] group-hover:underline">
                                {emp.full_name}
                              </div>
                              <div className="font-mono text-[0.75rem] text-[var(--text-muted)]">
                                {emp.employee_code || "—"}
                              </div>
                            </div>
                          </Link>
                        </td>
                        <td className="px-5 py-3.5">
                          <div className="font-medium text-[var(--text)]">{emp.designations?.name || emp.role}</div>
                          <div className="text-[0.75rem] text-[var(--text-muted)] mt-0.5">
                            {emp.departments?.name || "General"} · {emp.branches?.name || "Main Office"}
                          </div>
                        </td>
                        <td className="px-5 py-3.5">
                          {!day ? (
                            <Badge variant="neutral">Unmarked</Badge>
                          ) : (
                            <div className="space-y-1">
                              <div className="flex items-center gap-2">
                                <Badge
                                  showIcon
                                  variant={
                                    day.status === "present"
                                      ? "primary"
                                      : day.status === "absent"
                                      ? "danger"
                                      : day.status === "late" || day.status === "incomplete"
                                      ? "warning"
                                      : "muted"
                                  }
                                >
                                  {STATUS_LABELS[day.status] ?? day.status}
                                  {workedHrs && Number(workedHrs) > 0 ? ` · ${workedHrs}h` : ""}
                                </Badge>
                                {cap && signedCaptures[cap.capture_photo_path] && (
                                  <button
                                    type="button"
                                    onClick={() => setPreviewUrl(signedCaptures[cap.capture_photo_path])}
                                    className="inline-flex items-center gap-1 text-[0.75rem] font-medium text-[var(--link)] hover:underline cursor-pointer"
                                  >
                                    <Camera className="h-3.5 w-3.5" /> Photo
                                  </button>
                                )}
                              </div>
                              {day.first_check_in_at && (
                                <div className="text-[0.75rem] text-[var(--text-muted)]">
                                  {formatIstTime(day.first_check_in_at)} – {formatIstTime(day.last_check_out_at)}
                                </div>
                              )}
                            </div>
                          )}
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          {attendanceModes.manual ? (
                            <div className="inline-flex items-center gap-1.5 relative">
                              {(
                                [
                                  { st: "present", label: "Present" },
                                  { st: "late", label: "Late" },
                                  { st: "half_day", label: "Half Day" },
                                  { st: "absent", label: "Absent" },
                                ] as const
                              ).map((btn) => {
                                const isActive = day?.status === btn.st;
                                return (
                                  <Button
                                    key={btn.st}
                                    size="sm"
                                    variant={isActive ? "primary" : "secondary"}
                                    aria-pressed={isActive}
                                    disabled={busyId === emp.id}
                                    onClick={() => quickMark(emp, btn.st)}
                                  >
                                    {isActive && <Check className="h-3.5 w-3.5" />}
                                    {btn.label}
                                  </Button>
                                );
                              })}

                              <IconButton
                                size="sm"
                                variant="ghost"
                                aria-label="More options"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setOpenMenuId(openMenuId === emp.id ? null : emp.id);
                                }}
                              >
                                <MoreHorizontal className="h-4 w-4" />
                              </IconButton>

                              {openMenuId === emp.id && (
                                <div
                                  onClick={(e) => e.stopPropagation()}
                                  className="absolute right-0 top-9 z-30 w-44 rounded-[0.75rem] border border-[var(--border)] bg-[var(--surface)] py-1.5 shadow-lg text-left text-[0.75rem]"
                                >
                                  <Link
                                    href={`/people/${emp.id}`}
                                    className="flex items-center gap-2 px-3 py-2 text-[var(--text)] hover:bg-[var(--primary-soft)]"
                                  >
                                    <User className="h-4 w-4 text-[var(--text-muted)]" /> View Profile
                                  </Link>
                                  <button
                                    type="button"
                                    onClick={() => openManualForWorker(emp.id, day)}
                                    className="w-full flex items-center gap-2 px-3 py-2 text-[var(--text)] hover:bg-[var(--primary-soft)] cursor-pointer"
                                  >
                                    <PenSquare className="h-4 w-4 text-[var(--text-muted)]" /> Edit Exact Times
                                  </button>
                                </div>
                              )}
                            </div>
                          ) : (
                            <Link href={`/people/${emp.id}`}>
                              <Button size="sm" variant="secondary">
                                <User className="h-3.5 w-3.5" /> View Profile
                              </Button>
                            </Link>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </TableCard>
          </div>

          {/* Mobile Row Cards — crisp minimal layout */}
          <div className="md:hidden space-y-2.5">
            {filtered.map(({ emp, day }: any) => {
              const workedHrs = day?.worked_minutes ? (day.worked_minutes / 60).toFixed(1) : null;
              return (
                <div
                  key={emp.id}
                  className="rounded-[0.75rem] border border-[var(--border)] bg-[var(--surface)] p-3.5 space-y-3"
                >
                  <div className="flex items-center justify-between gap-2.5">
                    <Link href={`/people/${emp.id}`} className="flex items-center gap-2.5 min-w-0">
                      <Avatar name={emp.full_name} className="h-9 w-9" />
                      <div className="min-w-0">
                        <div className="text-[0.875rem] font-semibold text-[var(--text)] truncate">{emp.full_name}</div>
                        <div className="text-[0.75rem] text-[var(--text-muted)] truncate tabular-nums">
                          {day?.first_check_in_at
                            ? `${formatIstTime(day.first_check_in_at)} – ${day.last_check_out_at ? formatIstTime(day.last_check_out_at) : "now"}`
                            : emp.employee_code || emp.departments?.name || "—"}
                        </div>
                      </div>
                    </Link>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {!day ? (
                        <Badge variant="neutral">Unmarked</Badge>
                      ) : (
                        <Badge
                          variant={
                            day.status === "present"
                              ? "primary"
                              : day.status === "absent"
                              ? "danger"
                              : day.status === "late"
                              ? "warning"
                              : "muted"
                          }
                        >
                          {STATUS_LABELS[day.status] ?? day.status}
                          {workedHrs && Number(workedHrs) > 0 ? ` · ${workedHrs}h` : ""}
                        </Badge>
                      )}
                      {attendanceModes.manual && (
                        <button
                          type="button"
                          onClick={() => openManualForWorker(emp.id, day)}
                          aria-label={`Edit times for ${emp.full_name}`}
                          className="h-7 w-7 rounded-full inline-flex items-center justify-center text-[var(--muted)] hover:bg-[var(--surface-muted)] cursor-pointer"
                        >
                          <PenSquare className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                  {attendanceModes.manual ? (
                    <div className="grid grid-cols-4 gap-1.5">
                      {(
                        [
                          { st: "present", label: "Present" },
                          { st: "late", label: "Late" },
                          { st: "half_day", label: "Half" },
                          { st: "absent", label: "Absent" },
                        ] as const
                      ).map((btn) => {
                        const isActive = day?.status === btn.st;
                        return (
                          <button
                            key={btn.st}
                            type="button"
                            aria-pressed={isActive}
                            onClick={() => quickMark(emp, btn.st)}
                            className={`h-8 rounded-[0.5rem] border text-[0.75rem] font-medium transition-colors cursor-pointer ${
                              isActive
                                ? "bg-[var(--primary)] border-[var(--primary)] text-white"
                                : "bg-[var(--surface)] border-[var(--border)] text-[var(--secondary)] hover:bg-[var(--surface-muted)]"
                            }`}
                          >
                            {btn.label}
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="flex justify-end">
                      <Link href={`/people/${emp.id}`}>
                        <Button size="sm" variant="secondary">View Profile</Button>
                      </Link>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </>
      )}

      <ConfirmDialog
        open={Boolean(bulkConfirm)}
        onClose={() => setBulkConfirm(null)}
        onConfirm={executeBulkPresent}
        title="Confirm Bulk Present"
        message={
          bulkConfirm
            ? `Mark ${formatIndianNumber(bulkConfirm.ids.length)} unmarked or selected staff member(s) as Present for ${formatDisplayDate(selectedDate)}? Existing attendance marks on other staff will be kept unchanged.`
            : ""
        }
        confirmLabel={bulkConfirm ? `Mark ${formatIndianNumber(bulkConfirm.ids.length)} Present` : "Confirm"}
      />

      <Dialog
        open={manualOpen}
        onClose={() => setManualOpen(false)}
        title={`Manual Entry (${formatDisplayDate(selectedDate)})`}
        footer={
          <>
            <Button variant="secondary" onClick={() => setManualOpen(false)}>
              Cancel
            </Button>
            <Button onClick={saveManualAttendance}>Save Attendance</Button>
          </>
        }
      >
        <div className="space-y-4">
          <Field label="Employee">
            <Select value={manualUser} onChange={(e) => setManualUser(e.target.value)}>
              {staff.map((s: any) => (
                <option key={s.id} value={s.id}>
                  {s.full_name} ({s.employee_code || "No ID"})
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Status">
            <Select value={manualStatus} onChange={(e) => setManualStatus(e.target.value)}>
              <option value="present">Present</option>
              <option value="late">Late</option>
              <option value="half_day">Half Day</option>
              <option value="incomplete">Incomplete</option>
              <option value="absent">Absent</option>
            </Select>
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Check In Time">
              <Input type="time" value={manualIn} onChange={(e) => setManualIn(e.target.value)} />
            </Field>
            <Field label="Check Out Time">
              <Input type="time" value={manualOut} onChange={(e) => setManualOut(e.target.value)} />
            </Field>
          </div>
          <Field label="Reason">
            <Textarea
              required
              placeholder="Write a short reason for this manual edit..."
              value={manualReason}
              onChange={(e) => setManualReason(e.target.value)}
            />
          </Field>
        </div>
      </Dialog>

      <Dialog
        open={Boolean(previewUrl)}
        onClose={() => setPreviewUrl(null)}
        title="Check-In Capture Photo"
        maxWidth="max-w-md"
        footer={
          <Button variant="secondary" onClick={() => setPreviewUrl(null)}>
            Close
          </Button>
        }
      >
        {previewUrl && <img src={previewUrl} alt="Capture" className="w-full rounded-[0.5rem] object-cover max-h-96" />}
      </Dialog>
    </div>
  );
}
