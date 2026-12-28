"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { formatDisplayDate } from "@/lib/time";
import { Badge, Button, EmptyState, FilterChip, TableCard, useToast } from "@/components/ui";

const TYPE_LABELS: Record<string, string> = {
  wfh: "Work From Home",
  on_duty: "On Duty",
  field_visit: "Field Visit",
};

export function RemoteWorkClient({ adminProfile, requests }: any) {
  const router = useRouter();
  const supabase = createClient();
  const { toast } = useToast();
  const [filter, setFilter] = useState("all");
  const [notice, setNotice] = useState<{ type: "info" | "error"; text: string } | null>(null);
  const [items, setItems] = useState<any[]>(requests);
  const [, startTransition] = useTransition();

  useEffect(() => {
    setItems(requests);
  }, [requests]);

  useEffect(() => {
    if (!notice) return;
    toast({ message: notice.text, tone: notice.type === "error" ? "error" : "info" });
    setNotice(null);
  }, [notice, toast]);

  const filtered = items.filter((r: any) => filter === "all" || r.request_type === filter);

  async function decide(id: string, status: "approved" | "rejected") {
    const prev = items;
    setItems((curr) => curr.map((r) => (r.id === id ? { ...r, status } : r)));
    setNotice({ type: "info", text: `Request ${status}.` });

    const { error } = await supabase
      .from("remote_work_requests")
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
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-0.5">
          <h2 className="text-[1rem] font-semibold text-[var(--text)]">WFH &amp; Field Work Requests</h2>
          <p className="text-[0.875rem] text-[var(--text-muted)]">Approve or reject work-from-home and client site visit requests</p>
        </div>
        <div className="flex flex-nowrap overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible sm:pb-0 gap-2 max-w-full">
          {[
            { id: "all", label: "All" },
            { id: "wfh", label: "WFH" },
            { id: "on_duty", label: "On Duty" },
            { id: "field_visit", label: "Field Visit" },
          ].map((t) => (
            <FilterChip key={t.id} label={t.label} active={filter === t.id} onClick={() => setFilter(t.id)} className="shrink-0" />
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState message="No WFH or field visit requests in this view." />
      ) : (
        <>
          <div className="hidden md:block">
            <TableCard>
              <table className="w-full text-left text-[0.875rem]">
                <thead className="h-[2.75rem] bg-[var(--surface-muted)] border-b border-[var(--border)] text-[0.75rem] font-medium uppercase tracking-[0.04em] text-[var(--text-muted)]">
                  <tr>
                    <th className="px-5 py-3">Employee</th>
                    <th className="px-5 py-3">Type</th>
                    <th className="px-5 py-3">Dates</th>
                    <th className="px-5 py-3">Location</th>
                    <th className="px-5 py-3">Reason</th>
                    <th className="px-5 py-3">Status</th>
                    <th className="px-5 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border)] tabular-nums">
                  {filtered.map((r: any) => (
                    <tr key={r.id} className="hover:bg-[var(--surface-subtle)]/70">
                      <td className="px-5 py-3.5">
                        <div className="font-medium text-[var(--text)]">{r.profiles?.full_name}</div>
                        <div className="text-[0.75rem] text-[var(--text-muted)] mt-0.5">
                          <span className="font-mono">{r.profiles?.employee_code}</span> · {r.profiles?.branches?.name}
                        </div>
                      </td>
                      <td className="px-5 py-3.5">
                        <Badge variant="neutral">{TYPE_LABELS[r.request_type] ?? r.request_type}</Badge>
                      </td>
                      <td className="px-5 py-3.5 text-[var(--text-secondary)]">
                        {formatDisplayDate(r.start_date)} – {formatDisplayDate(r.end_date)}
                      </td>
                      <td className="px-5 py-3.5 text-[var(--text-secondary)]">{r.client_or_site || r.location_note || "—"}</td>
                      <td className="px-5 py-3.5 text-[var(--text-secondary)] max-w-xs">{r.reason}</td>
                      <td className="px-5 py-3.5">
                        <Badge variant={r.status === "approved" ? "primary" : r.status === "pending" ? "warning" : "muted"}>
                          {r.status}
                        </Badge>
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        {r.status === "pending" ? (
                          <div className="inline-flex gap-1.5">
                            <Button size="sm" variant="danger" onClick={() => decide(r.id, "rejected")}>Reject</Button>
                            <Button size="sm" variant="primary" onClick={() => decide(r.id, "approved")}>Approve</Button>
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
            {filtered.map((r: any) => (
              <div key={r.id} className="rounded-[0.75rem] border border-[var(--border)] bg-[var(--surface)] p-4 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-[0.875rem] font-semibold text-[var(--text)] truncate">{r.profiles?.full_name}</div>
                    <div className="text-[0.75rem] text-[var(--text-muted)] tabular-nums mt-0.5">
                      {TYPE_LABELS[r.request_type] ?? r.request_type} · {formatDisplayDate(r.start_date)}
                    </div>
                  </div>
                  <Badge variant={r.status === "approved" ? "primary" : r.status === "pending" ? "warning" : "muted"}>
                    {r.status}
                  </Badge>
                </div>
                {r.reason && <p className="text-[0.8125rem] text-[var(--secondary)] line-clamp-2">{r.reason}</p>}
                {r.status === "pending" && (
                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <Button size="sm" variant="danger" onClick={() => decide(r.id, "rejected")}>Reject</Button>
                    <Button size="sm" variant="primary" onClick={() => decide(r.id, "approved")}>Approve</Button>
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
