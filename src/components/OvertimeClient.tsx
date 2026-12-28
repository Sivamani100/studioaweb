"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { formatDisplayDate } from "@/lib/time";
import { Badge, Button, EmptyState, TableCard, useToast } from "@/components/ui";

export function OvertimeClient({ adminProfile, claims }: any) {
  const router = useRouter();
  const supabase = createClient();
  const { toast } = useToast();
  const [notice, setNotice] = useState<{ type: "info" | "error"; text: string } | null>(null);
  const [items, setItems] = useState<any[]>(claims);
  const [, startTransition] = useTransition();

  useEffect(() => {
    setItems(claims);
  }, [claims]);

  useEffect(() => {
    if (!notice) return;
    toast({ message: notice.text, tone: notice.type === "error" ? "error" : "info" });
    setNotice(null);
  }, [notice, toast]);

  async function decide(id: string, status: "approved" | "rejected") {
    const prev = items;
    setItems((curr) => curr.map((c) => (c.id === id ? { ...c, status } : c)));
    setNotice({ type: "info", text: `Claim ${status}.` });

    const { error } = await supabase
      .from("overtime_compoff_requests")
      .update({ status, reviewed_by: adminProfile.id, reviewed_at: new Date().toISOString() })
      .eq("id", id);
    if (error) {
      setItems(prev);
      setNotice({ type: "error", text: error.message });
      return;
    }
    startTransition(() => router.refresh());
  }

  return (
    <div className="space-y-7">
      <div className="space-y-0.5">
        <h2 className="text-[1rem] font-semibold text-[var(--text)]">Overtime &amp; Comp-Off Claims</h2>
        <p className="text-[0.875rem] text-[var(--text-muted)]">Review extra work hours and compensatory off requests</p>
      </div>

      {items.length === 0 ? (
        <EmptyState message="No overtime or comp-off claims submitted yet." />
      ) : (
        <>
          <div className="hidden md:block">
            <TableCard>
              <table className="w-full text-left text-[0.875rem]">
                <thead className="h-[2.75rem] bg-[var(--surface-muted)] border-b border-[var(--border)] text-[0.75rem] font-medium uppercase tracking-[0.04em] text-[var(--text-muted)]">
                  <tr>
                    <th className="px-5 py-3">Employee</th>
                    <th className="px-5 py-3">Work Date</th>
                    <th className="px-5 py-3">Claim Type</th>
                    <th className="px-5 py-3 text-right">Extra Hours</th>
                    <th className="px-5 py-3 text-right">Comp-Off</th>
                    <th className="px-5 py-3">Reason</th>
                    <th className="px-5 py-3">Status</th>
                    <th className="px-5 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border)] tabular-nums">
                  {items.map((c: any) => (
                    <tr key={c.id} className="hover:bg-[var(--surface-subtle)]/70">
                      <td className="px-5 py-3.5">
                        <div className="font-medium text-[var(--text)]">{c.profiles?.full_name}</div>
                        <div className="font-mono text-[0.75rem] text-[var(--text-muted)] mt-0.5">{c.profiles?.employee_code}</div>
                      </td>
                      <td className="px-5 py-3.5 text-[var(--text-secondary)]">{formatDisplayDate(c.work_date)}</td>
                      <td className="px-5 py-3.5">
                        <Badge variant="neutral">{c.claim_type === "comp_off" ? "Comp Off" : "Overtime"}</Badge>
                      </td>
                      <td className="px-5 py-3.5 text-right font-medium text-[var(--text)]">{(c.extra_minutes / 60).toFixed(1)}h</td>
                      <td className="px-5 py-3.5 text-right text-[var(--text-secondary)]">{c.comp_off_days > 0 ? `${c.comp_off_days}d` : "—"}</td>
                      <td className="px-5 py-3.5 text-[var(--text-secondary)] max-w-xs">{c.reason}</td>
                      <td className="px-5 py-3.5">
                        <Badge variant={c.status === "approved" ? "primary" : c.status === "pending" ? "warning" : "muted"}>
                          {c.status}
                        </Badge>
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        {c.status === "pending" ? (
                          <div className="inline-flex gap-1.5">
                            <Button size="sm" variant="danger" onClick={() => decide(c.id, "rejected")}>Reject</Button>
                            <Button size="sm" variant="primary" onClick={() => decide(c.id, "approved")}>Approve</Button>
                          </div>
                        ) : (
                          <span className="text-[0.75rem] text-[var(--text-muted)]">Reviewed</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </TableCard>
          </div>

          <div className="md:hidden space-y-3">
            {items.map((c: any) => (
              <div key={c.id} className="rounded-[0.75rem] border border-[var(--border)] bg-[var(--surface)] p-4 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-[0.875rem] font-semibold text-[var(--text)] truncate">{c.profiles?.full_name}</div>
                    <div className="text-[0.75rem] text-[var(--text-muted)] tabular-nums mt-0.5">
                      {(c.extra_minutes / 60).toFixed(1)}h · {formatDisplayDate(c.work_date)}
                    </div>
                  </div>
                  <Badge variant={c.status === "approved" ? "primary" : c.status === "pending" ? "warning" : "muted"}>
                    {c.status}
                  </Badge>
                </div>
                {c.reason && <p className="text-[0.8125rem] text-[var(--secondary)] line-clamp-2">{c.reason}</p>}
                {c.status === "pending" && (
                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <Button size="sm" variant="danger" onClick={() => decide(c.id, "rejected")}>Reject</Button>
                    <Button size="sm" variant="primary" onClick={() => decide(c.id, "approved")}>Approve</Button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
