"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { formatDisplayDate, formatIndianNumber, formatShiftTiming } from "@/lib/time";
import {
  Badge,
  Button,
  ErrorState,
  Field,
  Input,
  SectionCard,
  Select,
  TableCard,
  useToast,
} from "@/components/ui";

const SCOPE_LABELS: Record<string, string> = {
  person_date: "One Worker (Single Day)",
  roster: "Weekly Plan",
  person: "One Worker (Regular)",
  team: "Whole Team",
  department: "Whole Department",
  branch: "Whole Office",
  company: "All Company",
};

export function RostersClient({
  adminProfile,
  assignments,
  shifts,
  staff,
  teams,
  departments,
  branches,
  swaps,
}: any) {
  const router = useRouter();
  const supabase = createClient();
  const { toast } = useToast();

  const [scopeType, setScopeType] = useState("person");
  const [targetId, setTargetId] = useState(staff[0]?.id ?? "");
  const [shiftId, setShiftId] = useState(shifts[0]?.id ?? "");
  const [effectiveFrom, setEffectiveFrom] = useState(new Date().toISOString().slice(0, 10));
  const [notes, setNotes] = useState("");
  const [notice, setNotice] = useState<{ type: "info" | "error"; text: string } | null>(null);
  const [assignmentsList, setAssignmentsList] = useState<any[]>(assignments);
  const [swapsList, setSwapsList] = useState<any[]>(swaps);
  const [, startTransition] = useTransition();

  useEffect(() => {
    setAssignmentsList(assignments);
    setSwapsList(swaps);
  }, [assignments, swaps]);

  useEffect(() => {
    if (!notice) return;
    toast({ message: notice.text, tone: notice.type === "error" ? "error" : "info" });
    setNotice(null);
  }, [notice, toast]);

  const affectedCount = useMemo(() => {
    if (scopeType === "company") return staff.length;
    if (scopeType === "branch") return staff.filter((s: any) => s.branch_id === targetId).length;
    if (scopeType === "department") return staff.filter((s: any) => s.department_id === targetId).length;
    if (scopeType === "team") return staff.filter((s: any) => s.team_id === targetId).length;
    return targetId ? 1 : 0;
  }, [scopeType, targetId, staff]);

  async function assignShift(e: React.FormEvent) {
    e.preventDefault();
    setNotice(null);
    if (!shiftId) {
      setNotice({ type: "error", text: "Please select a shift timing." });
      return;
    }
    if (scopeType !== "company" && !targetId) {
      setNotice({ type: "error", text: "Please select a target worker or group." });
      return;
    }
    const payload: any = {
      org_id: adminProfile.org_id,
      scope_type: scopeType,
      shift_id: shiftId,
      effective_from: effectiveFrom,
      is_published: true,
      notes: notes || null,
      assigned_by: adminProfile.id,
    };
    if (["person", "roster", "person_date"].includes(scopeType)) payload.target_user_id = targetId;
    if (scopeType === "team") payload.target_team_id = targetId;
    if (scopeType === "department") payload.target_department_id = targetId;
    if (scopeType === "branch") payload.target_branch_id = targetId;

    const { data, error } = await supabase
      .from("shift_assignments")
      .insert(payload)
      .select("*, shifts(name, shift_type), profiles!shift_assignments_target_user_id_fkey(full_name), teams(name), departments(name), branches(name)")
      .single();
    if (error) {
      setNotice({ type: "error", text: error.message });
      return;
    }
    if (data) setAssignmentsList((prev) => [data, ...prev]);
    setNotice({ type: "info", text: `Shift assigned to ${affectedCount} worker(s) starting ${formatDisplayDate(effectiveFrom)}.` });
    setNotes("");
    startTransition(() => router.refresh());
  }

  async function handleSwap(swap: any, status: "approved" | "rejected") {
    const prev = swapsList;
    setSwapsList((curr) => curr.filter((s) => s.id !== swap.id));
    setNotice({ type: "info", text: `Shift swap ${status}.` });

    const { error } = await supabase
      .from("shift_swap_requests")
      .update({ status, reviewed_by: adminProfile.id, reviewed_at: new Date().toISOString() })
      .eq("id", swap.id);
    if (error) {
      setSwapsList(prev);
      setNotice({ type: "error", text: error.message });
      return;
    }
    if (status === "approved") {
      await supabase.from("shift_assignments").insert({
        org_id: adminProfile.org_id,
        scope_type: "person_date",
        target_user_id: swap.requester_id,
        shift_id: swap.requested_shift_id,
        effective_from: swap.work_date,
        effective_to: swap.work_date,
        assigned_by: adminProfile.id,
        notes: "Approved shift swap",
      });
    }
    startTransition(() => router.refresh());
  }

  return (
    <div className="space-y-7">
      <SectionCard title="Shift Coverage" subtitle="Configured shift timings across all offices">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {shifts.map((s: any) => (
            <div
              key={s.id}
              className="rounded-[0.5rem] border border-[var(--border)] bg-[var(--surface-subtle)] px-3.5 py-3 space-y-1"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="text-[0.875rem] font-semibold text-[var(--text)] truncate">{s.name}</div>
                <Badge variant="neutral">{s.shift_type}</Badge>
              </div>
              <div className="text-[0.75rem] text-[var(--secondary)] tabular-nums">
                {formatShiftTiming(s)} · Grace {formatIndianNumber(s.grace_minutes)} mins
              </div>
            </div>
          ))}
        </div>
      </SectionCard>

      <SectionCard title="Assign Work Shift" subtitle="Historical attendance records remain unchanged.">
        <form onSubmit={assignShift} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
            <Field label="Scope">
              <Select
                value={scopeType}
                onChange={(e) => {
                  const v = e.target.value;
                  setScopeType(v);
                  if (["person", "roster", "person_date"].includes(v)) setTargetId(staff[0]?.id ?? "");
                  else if (v === "team") setTargetId(teams[0]?.id ?? "");
                  else if (v === "department") setTargetId(departments[0]?.id ?? "");
                  else if (v === "branch") setTargetId(branches[0]?.id ?? "");
                  else setTargetId("");
                }}
              >
                <option value="person">One Worker (Regular)</option>
                <option value="person_date">One Worker (Single Day)</option>
                <option value="team">Whole Team</option>
                <option value="department">Whole Department</option>
                <option value="branch">Whole Office</option>
                <option value="company">All Company</option>
              </Select>
            </Field>

            {scopeType !== "company" && (
              <Field label="Target Worker / Group">
                <Select value={targetId} onChange={(e) => setTargetId(e.target.value)}>
                  {["person", "roster", "person_date"].includes(scopeType) &&
                    staff.map((s: any) => <option key={s.id} value={s.id}>{s.full_name}</option>)}
                  {scopeType === "team" &&
                    teams.map((t: any) => <option key={t.id} value={t.id}>{t.name}</option>)}
                  {scopeType === "department" &&
                    departments.map((d: any) => <option key={d.id} value={d.id}>{d.name}</option>)}
                  {scopeType === "branch" &&
                    branches.map((b: any) => <option key={b.id} value={b.id}>{b.name}</option>)}
                </Select>
              </Field>
            )}

            <Field label="Work Shift">
              <Select value={shiftId} onChange={(e) => setShiftId(e.target.value)}>
                {shifts.map((sh: any) => (
                  <option key={sh.id} value={sh.id}>{sh.name}</option>
                ))}
              </Select>
            </Field>

            <Field label="Effective From">
              <Input type="date" value={effectiveFrom} onChange={(e) => setEffectiveFrom(e.target.value)} />
            </Field>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-[0.75rem] text-[var(--text-secondary)]">
              Applies to <strong className="text-[var(--primary)] tabular-nums">{affectedCount}</strong> worker(s) from{" "}
              {formatDisplayDate(effectiveFrom)}.
            </span>
            <Button type="submit" variant="primary">Save Shift Assignment</Button>
          </div>
        </form>
      </SectionCard>

      {swapsList.length > 0 && (
        <SectionCard title={`Shift Swap Requests (${swapsList.length})`} contentClassName="divide-y divide-[var(--border)]">
          {swapsList.map((sw: any) => (
            <div key={sw.id} className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0 text-[0.875rem]">
              <div>
                <span className="font-medium text-[var(--text)]">{sw.profiles?.full_name}</span> requested{" "}
                <span className="font-medium text-[var(--primary)]">{sw.shifts?.name}</span> on{" "}
                {formatDisplayDate(sw.work_date)} — {sw.reason}
              </div>
              <div className="flex gap-2">
                <Button size="sm" variant="danger" onClick={() => handleSwap(sw, "rejected")}>Reject</Button>
                <Button size="sm" variant="primary" onClick={() => handleSwap(sw, "approved")}>Approve</Button>
              </div>
            </div>
          ))}
        </SectionCard>
      )}

      <div className="hidden md:block">
        <TableCard title="Active Shift Rules">
          <table className="w-full text-left text-[0.875rem]">
            <thead className="h-[2.75rem] bg-[var(--surface-muted)] border-b border-[var(--border)] text-[0.75rem] font-medium uppercase tracking-[0.04em] text-[var(--text-muted)]">
              <tr>
                <th className="px-5 py-3">Scope</th>
                <th className="px-5 py-3">Assignee</th>
                <th className="px-5 py-3">Shift</th>
                <th className="px-5 py-3 text-right">Effective From</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)] tabular-nums">
              {assignmentsList.map((a: any) => (
                <tr key={a.id} className="hover:bg-[var(--surface-subtle)]/70">
                  <td className="px-5 py-3.5">
                    <Badge variant="neutral">{SCOPE_LABELS[a.scope_type] ?? a.scope_type}</Badge>
                  </td>
                  <td className="px-5 py-3.5 text-[var(--text)]">
                    {a.profiles?.full_name || a.teams?.name || a.departments?.name || a.branches?.name || "All Workers"}
                  </td>
                  <td className="px-5 py-3.5 font-medium text-[var(--text)]">{a.shifts?.name}</td>
                  <td className="px-5 py-3.5 text-right text-[var(--text-secondary)]">{formatDisplayDate(a.effective_from)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableCard>
      </div>

      <div className="md:hidden space-y-3">
        <div className="text-[0.875rem] font-semibold text-[var(--text)] px-0.5">Active Shift Rules</div>
        {assignmentsList.map((a: any) => (
          <div key={a.id} className="rounded-[0.75rem] border border-[var(--border)] bg-[var(--surface)] p-4 space-y-2">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="text-[0.875rem] font-semibold text-[var(--text)] truncate">
                  {a.profiles?.full_name || a.teams?.name || a.departments?.name || a.branches?.name || "All Workers"}
                </div>
                <div className="text-[0.8125rem] text-[var(--secondary)] mt-0.5">{a.shifts?.name}</div>
              </div>
              <Badge variant="neutral">{SCOPE_LABELS[a.scope_type] ?? a.scope_type}</Badge>
            </div>
            <div className="text-[0.75rem] text-[var(--text-muted)] tabular-nums">
              From {formatDisplayDate(a.effective_from)}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
