"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { downloadCsv, formatIndianNumber } from "@/lib/time";
import { Download, Lock, Unlock } from "lucide-react";
import { Button, ConfirmDialog, EmptyState, ErrorState, Input, TableCard, useToast } from "@/components/ui";

export function PayrollClient({ adminProfile, monthYear, summary, currentPeriod }: any) {
  const router = useRouter();
  const supabase = createClient();
  const { toast } = useToast();
  const [month, setMonth] = useState(monthYear);
  const [busy, setBusy] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [notice, setNotice] = useState<{ type: "info" | "error"; text: string } | null>(null);
  const [lockedOverride, setLockedOverride] = useState<boolean | null>(null);
  const [, startTransition] = useTransition();

  useEffect(() => {
    setMonth(monthYear);
    setLockedOverride(null);
  }, [monthYear, currentPeriod]);

  useEffect(() => {
    if (!notice) return;
    toast({ message: notice.text, tone: notice.type === "error" ? "error" : "info" });
    setNotice(null);
  }, [notice, toast]);

  const serverLocked = currentPeriod?.status === "locked" || currentPeriod?.status === "exported";
  const isLocked = lockedOverride ?? serverLocked;

  async function toggleMonthLock() {
    setConfirmOpen(false);
    setBusy(true);
    setNotice(null);
    const nextStatus = isLocked ? "open" : "locked";
    setLockedOverride(nextStatus === "locked");

    if (currentPeriod) {
      const { error } = await supabase
        .from("payroll_periods")
        .update({
          status: nextStatus,
          locked_by: nextStatus === "locked" ? adminProfile.id : null,
          locked_at: nextStatus === "locked" ? new Date().toISOString() : null,
        })
        .eq("id", currentPeriod.id);
      if (error) {
        setLockedOverride(serverLocked);
        setNotice({ type: "error", text: error.message });
      } else {
        toast({ message: `Month ${month} is now ${nextStatus === "locked" ? "Locked" : "Open"}.`, tone: "success" });
      }
    } else {
      const { error } = await supabase.from("payroll_periods").insert({
        org_id: adminProfile.org_id,
        branch_id: null,
        month_year: month,
        status: "locked",
        locked_by: adminProfile.id,
        locked_at: new Date().toISOString(),
      });
      if (error) {
        setLockedOverride(serverLocked);
        setNotice({ type: "error", text: error.message });
      } else {
        toast({ message: `Month ${month} is now Locked.`, tone: "success" });
      }
    }
    setBusy(false);
    startTransition(() => router.refresh());
  }

  const totals = summary.reduce(
    (acc: any, s: any) => ({
      present: acc.present + Number(s.present_days ?? 0),
      late: acc.late + Number(s.late_days ?? 0),
      half: acc.half + Number(s.half_days ?? 0),
      leave: acc.leave + Number(s.paid_leave_days ?? 0),
      absent: acc.absent + Number(s.unpaid_or_absent_days ?? 0),
      ot: acc.ot + Number(s.overtime_hours ?? 0),
      payable: acc.payable + Number(s.payable_days ?? 0),
    }),
    { present: 0, late: 0, half: 0, leave: 0, absent: 0, ot: 0, payable: 0 }
  );

  return (
    <div className="space-y-7">
      <div className="flex flex-col md:flex-row md:flex-wrap md:items-center md:justify-between gap-3 md:gap-4">
        <div className="space-y-0.5">
          <h2 className="text-[1rem] font-semibold text-[var(--text)]">Monthly Salary Sheet ({month})</h2>
          <p className="text-[0.875rem] text-[var(--text-muted)]">
            Review payable days, export CSV, and lock the month once verified
          </p>
        </div>

        <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2.5">
          <Input
            type="month"
            value={month}
            onChange={(e) => {
              setMonth(e.target.value);
              startTransition(() => router.push(`/payroll?month=${e.target.value}`));
            }}
            className="w-full sm:w-44 shrink-0"
          />
          <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center sm:gap-2.5">
          <Button
            size="md"
            variant={isLocked ? "danger" : "secondary"}
            loading={busy}
            onClick={() => setConfirmOpen(true)}
          >
            {isLocked ? <Unlock className="h-4 w-4" /> : <Lock className="h-4 w-4" />}
            {isLocked ? "Unlock Month" : "Lock Month"}
          </Button>
          <Button
            size="md"
            variant="primary"
            onClick={() =>
              downloadCsv(
                `salary-sheet-${month}.csv`,
                ["Worker ID", "Name", "Office", "Department", "Full Days", "Late Days", "Half Days", "Paid Leave", "Absent", "Extra Hours", "Total Paid Days"],
                summary.map((s: any) => [
                  s.employee_code,
                  s.full_name,
                  s.branch_name,
                  s.department_name,
                  s.present_days,
                  s.late_days,
                  s.half_days,
                  s.paid_leave_days,
                  s.unpaid_or_absent_days,
                  s.overtime_hours,
                  s.payable_days,
                ])
              )
            }
          >
            <Download className="h-4 w-4" /> Export CSV
          </Button>
          </div>
        </div>
      </div>

      {summary.length === 0 ? (
        <EmptyState message="No payroll attendance data recorded for this month." />
      ) : (
        <>
          <div className="hidden md:block">
            <TableCard>
              <table className="w-full text-left text-[0.875rem]">
                <thead className="h-[2.75rem] bg-[var(--surface-muted)] border-b border-[var(--border)] text-[0.75rem] font-medium uppercase tracking-[0.04em] text-[var(--text-muted)]">
                  <tr>
                    <th className="px-5 py-3">Employee</th>
                    <th className="px-5 py-3">Branch &amp; Dept</th>
                    <th className="px-5 py-3 text-right">On Time</th>
                    <th className="px-5 py-3 text-right">Late</th>
                    <th className="px-5 py-3 text-right">Half Day</th>
                    <th className="px-5 py-3 text-right">Paid Leave</th>
                    <th className="px-5 py-3 text-right">Absent</th>
                    <th className="px-5 py-3 text-right">Overtime</th>
                    <th className="px-5 py-3 text-right">Payable Days</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border)] tabular-nums">
                  {summary.map((s: any) => (
                    <tr key={s.user_id} className="hover:bg-[var(--surface-subtle)]/70">
                      <td className="px-5 py-3.5">
                        <div className="font-medium text-[var(--text)]">{s.full_name}</div>
                        <div className="font-mono text-[0.75rem] text-[var(--text-muted)] mt-0.5">{s.employee_code}</div>
                      </td>
                      <td className="px-5 py-3.5 text-[var(--text-secondary)]">
                        {s.branch_name} · {s.department_name}
                      </td>
                      <td className="px-5 py-3.5 text-right font-medium">{formatIndianNumber(s.present_days)}</td>
                      <td className="px-5 py-3.5 text-right text-[var(--accent-text)]">{formatIndianNumber(s.late_days)}</td>
                      <td className="px-5 py-3.5 text-right">{formatIndianNumber(s.half_days)}</td>
                      <td className="px-5 py-3.5 text-right">{formatIndianNumber(s.paid_leave_days)}</td>
                      <td className="px-5 py-3.5 text-right text-[var(--danger-text)]">{formatIndianNumber(s.unpaid_or_absent_days)}</td>
                      <td className="px-5 py-3.5 text-right">{s.overtime_hours}h</td>
                      <td className="px-5 py-3.5 text-right font-bold text-[var(--link)]">{s.payable_days}</td>
                    </tr>
                  ))}
                  <tr className="bg-[var(--surface-muted)] font-semibold">
                    <td className="px-5 py-3.5" colSpan={2}>Total ({summary.length} employees)</td>
                    <td className="px-5 py-3.5 text-right">{formatIndianNumber(totals.present)}</td>
                    <td className="px-5 py-3.5 text-right">{formatIndianNumber(totals.late)}</td>
                    <td className="px-5 py-3.5 text-right">{formatIndianNumber(totals.half)}</td>
                    <td className="px-5 py-3.5 text-right">{formatIndianNumber(totals.leave)}</td>
                    <td className="px-5 py-3.5 text-right">{formatIndianNumber(totals.absent)}</td>
                    <td className="px-5 py-3.5 text-right">{totals.ot.toFixed(1)}h</td>
                    <td className="px-5 py-3.5 text-right text-[var(--primary)]">{totals.payable.toFixed(1)}</td>
                  </tr>
                </tbody>
              </table>
            </TableCard>
          </div>

          <div className="md:hidden space-y-3">
            <div className="grid grid-cols-3 gap-2 rounded-[0.75rem] border border-[var(--border)] bg-[var(--surface-muted)] p-3 text-center">
              <div>
                <div className="text-[0.6875rem] text-[var(--text-muted)]">On Time</div>
                <div className="text-[0.9375rem] font-bold text-[var(--text)] tabular-nums">{formatIndianNumber(totals.present)}</div>
              </div>
              <div>
                <div className="text-[0.6875rem] text-[var(--text-muted)]">Absent</div>
                <div className="text-[0.9375rem] font-bold text-[var(--danger-text)] tabular-nums">{formatIndianNumber(totals.absent)}</div>
              </div>
              <div>
                <div className="text-[0.6875rem] text-[var(--text-muted)]">Payable</div>
                <div className="text-[0.9375rem] font-bold text-[var(--link)] tabular-nums">{totals.payable.toFixed(1)}d</div>
              </div>
            </div>
            <div className="rounded-[0.75rem] border border-[var(--border)] bg-[var(--surface)] divide-y divide-[var(--border)] overflow-hidden">
              {summary.map((s: any) => (
                <div key={s.user_id} className="px-3.5 py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-[0.875rem] font-semibold text-[var(--text)] truncate">{s.full_name}</div>
                    <div className="text-[0.75rem] text-[var(--text-muted)] tabular-nums mt-0.5">
                      {formatIndianNumber(s.present_days)} on time · {formatIndianNumber(s.late_days)} late · {formatIndianNumber(s.unpaid_or_absent_days)} abs
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-[1rem] font-bold text-[var(--link)] tabular-nums">{s.payable_days}</div>
                    <div className="text-[0.6875rem] text-[var(--text-muted)]">days</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </>
      )}

      <ConfirmDialog
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={toggleMonthLock}
        danger={isLocked}
        loading={busy}
        title={isLocked ? `Unlock Payroll (${month})?` : `Lock Payroll (${month})?`}
        message={
          isLocked
            ? `Unlocking ${month} allows further edits to attendance and payroll days for this period.`
            : `Locking ${month} finalizes attendance totals for salary export.`
        }
        confirmLabel={isLocked ? "Unlock Month" : "Lock Month"}
      />
    </div>
  );
}
