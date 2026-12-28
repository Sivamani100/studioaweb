"use client";

import { useMemo } from "react";
import { downloadCsv, formatDisplayDate, formatIndianNumber, formatMinutes } from "@/lib/time";
import { Download, Printer } from "lucide-react";
import { Button, ListRow, ProgressBar, SectionCard, StatCard } from "@/components/ui";

export function ReportsClient({ since, days, branches, leaves }: any) {
  const metrics = useMemo(() => {
    const workingDays = days.filter((d: any) => !["holiday", "week_off", "on_leave"].includes(d.status));
    const present = workingDays.filter((d: any) => d.status === "present").length;
    const late = workingDays.filter((d: any) => d.status === "late").length;
    const half = workingDays.filter((d: any) => d.status === "half_day").length;
    const incomplete = workingDays.filter((d: any) => d.status === "incomplete").length;
    const manual = days.filter((d: any) => d.is_manual).length;
    const withOut = days.filter((d: any) => d.first_check_in_at && d.last_check_out_at);
    const avgMins =
      withOut.length > 0 ? Math.round(withOut.reduce((a: number, d: any) => a + (d.worked_minutes ?? 0), 0) / withOut.length) : 0;

    const attendancePct =
      workingDays.length > 0 ? (((present + late + half * 0.5) / workingDays.length) * 100).toFixed(1) : "0.0";
    const totalCheckIns = present + late + half + incomplete;
    const onTimePct = totalCheckIns > 0 ? ((present / totalCheckIns) * 100).toFixed(1) : "0.0";
    const manualSharePct = days.length > 0 ? ((manual / days.length) * 100).toFixed(1) : "0.0";

    const byBranch = branches.map((b: any) => {
      const bDays = workingDays.filter((d: any) => d.profiles?.branch_id === b.id);
      const bPresent = bDays.filter((d: any) => d.status === "present" || d.status === "late").length;
      return {
        name: b.name,
        total: bDays.length,
        pct: bDays.length > 0 ? Math.round((bPresent / bDays.length) * 100) : 0,
      };
    });

    return {
      attendancePct,
      onTimePct,
      avgMins,
      incomplete,
      late,
      manual,
      manualSharePct,
      byBranch,
      totalLeaves: leaves.reduce((a: number, l: any) => a + Number(l.working_days_count ?? 0), 0),
    };
  }, [days, branches, leaves]);

  return (
    <div className="space-y-7">
      <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center sm:justify-between gap-3 md:gap-4 no-print">
        <div className="space-y-0.5">
          <h2 className="text-[1rem] font-semibold text-[var(--text)]">30-Day Analytics Summary</h2>
          <p className="text-[0.875rem] text-[var(--text-muted)]">Since {formatDisplayDate(since)}</p>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:flex">
          <Button size="md" variant="secondary" onClick={() => window.print()}>
            <Printer className="h-4 w-4" /> Print PDF
          </Button>
          <Button
            size="md"
            variant="primary"
            onClick={() =>
              downloadCsv(
                `attendance-report-${since}.csv`,
                ["Date", "Worker ID", "Name", "Status", "Worked Minutes", "Late Minutes", "Manual Edit"],
                days.map((d: any) => [
                  d.work_date,
                  d.profiles?.employee_code,
                  d.profiles?.full_name,
                  d.status,
                  d.worked_minutes,
                  d.late_minutes,
                  d.is_manual ? "Yes" : "No",
                ])
              )
            }
          >
            <Download className="h-4 w-4" /> Export CSV
          </Button>
        </div>
      </div>

      <div className="cq-region">
        <div className="grid-4-2-1">
          <StatCard label="Attendance Rate" value={`${metrics.attendancePct}%`} detail="Across working days" />
          <StatCard label="On-Time Rate" value={`${metrics.onTimePct}%`} detail="Within shift grace window" />
          <StatCard label="Avg Hours / Day" value={formatMinutes(metrics.avgMins)} detail="Days with check-out" />
          <StatCard label="Manual Entries" value={`${metrics.manualSharePct}%`} detail={`${formatIndianNumber(metrics.manual)} edited entries`} />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <SectionCard title="Branch Attendance Comparison">
          <div className="space-y-4">
            {metrics.byBranch.map((b: any) => (
              <div key={b.name} className="space-y-1.5">
                <div className="flex justify-between text-[0.875rem]">
                  <span className="font-medium text-[var(--text)]">{b.name}</span>
                  <span className={b.pct < 80 ? "font-semibold text-[var(--accent-text)] tabular-nums" : "font-semibold text-[var(--link)] tabular-nums"}>{b.pct}%</span>
                </div>
                <ProgressBar value={b.pct} tone="auto" />
              </div>
            ))}
          </div>
        </SectionCard>

        <SectionCard title="Attendance Exceptions (30 Days)">
          <ListRow label="Late Arrivals" value={formatIndianNumber(metrics.late)} dotColor="#E44808" />
          <ListRow label="Missed Check-Outs" value={formatIndianNumber(metrics.incomplete)} dotColor="#FC8000" />
          <ListRow label="Manual Corrections" value={formatIndianNumber(metrics.manual)} dotColor="#1474BC" />
          <ListRow label="Approved Leave Days" value={formatIndianNumber(metrics.totalLeaves)} dotColor="#F4C400" />
        </SectionCard>
      </div>
    </div>
  );
}
