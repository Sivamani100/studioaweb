"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import {
  Badge,
  Button,
  EmptyState,
  ErrorState,
  Input,
  SectionCard,
  SegmentedTabs,
  Select,
  TableCard,
  useToast,
} from "@/components/ui";

export function HelpdeskClient({ adminProfile, tickets, docs, admins }: any) {
  const router = useRouter();
  const supabase = createClient();
  const { toast } = useToast();
  const [tab, setTab] = useState<"tickets" | "docs">("tickets");
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState<{ type: "info" | "error"; text: string } | null>(null);
  const [ticketsList, setTicketsList] = useState<any[]>(tickets);
  const [docsList, setDocsList] = useState<any[]>(docs);
  const [, startTransition] = useTransition();

  useEffect(() => {
    setTicketsList(tickets);
    setDocsList(docs);
  }, [tickets, docs]);

  useEffect(() => {
    if (!notice) return;
    toast({ message: notice.text, tone: notice.type === "error" ? "error" : "info" });
    setNotice(null);
  }, [notice, toast]);

  async function updateTicket(id: string, status: string, assignedTo?: string) {
    const patch: any = { status };
    if (assignedTo !== undefined) patch.assigned_to = assignedTo || null;
    if (notes[id]) patch.resolution_notes = notes[id];
    if (status === "resolved" || status === "closed") patch.resolved_at = new Date().toISOString();

    const prev = ticketsList;
    setTicketsList((curr) => curr.map((t) => (t.id === id ? { ...t, ...patch } : t)));
    setNotice({ type: "info", text: "Updated helpdesk ticket." });

    const { error } = await supabase.from("helpdesk_tickets").update(patch).eq("id", id);
    if (error) {
      setTicketsList(prev);
      setNotice({ type: "error", text: error.message });
      return;
    }
    startTransition(() => router.refresh());
  }

  async function verifyDoc(id: string, verification_status: "verified" | "rejected") {
    const prev = docsList;
    setDocsList((curr) => curr.map((d) => (d.id === id ? { ...d, verification_status } : d)));
    setNotice({ type: "info", text: `Document ${verification_status}.` });

    const { error } = await supabase
      .from("employee_documents")
      .update({
        verification_status,
        verified_by: adminProfile.id,
        verified_at: new Date().toISOString(),
        rejection_reason: verification_status === "rejected" ? notes[id] || "Document unclear" : null,
      })
      .eq("id", id);
    if (error) {
      setDocsList(prev);
      setNotice({ type: "error", text: error.message });
      return;
    }
    startTransition(() => router.refresh());
  }

  return (
    <div className="space-y-7">
      <SegmentedTabs
        value={tab}
        onChange={setTab}
        tabs={[
          { id: "tickets", label: "Help Requests", count: ticketsList.length },
          { id: "docs", label: "Uploaded Documents", count: docsList.length },
        ]}
      />

      {tab === "tickets" ? (
        ticketsList.length === 0 ? (
          <EmptyState message="No helpdesk tickets in queue." />
        ) : (
          <div className="space-y-4">
            {ticketsList.map((t: any) => (
              <SectionCard key={t.id} contentClassName="space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[0.75rem] font-medium text-[var(--primary)]">{t.ticket_no}</span>
                      <span className="text-[0.875rem] font-semibold text-[var(--text)]">{t.subject}</span>
                    </div>
                    <div className="text-[0.75rem] text-[var(--text-muted)] mt-0.5">
                      {t.requester?.full_name} (<span className="font-mono">{t.requester?.employee_code}</span>) · {t.category.replace("_", " ")}
                    </div>
                  </div>
                  <Badge variant={t.status === "resolved" || t.status === "closed" ? "primary" : "warning"}>
                    {t.status === "open" ? "Open" : t.status === "in_progress" ? "In Progress" : "Resolved"}
                  </Badge>
                </div>

                <p className="text-[0.875rem] text-[var(--text-secondary)]">{t.description}</p>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <Select
                    defaultValue={t.assigned_to ?? ""}
                    onChange={(e) => updateTicket(t.id, t.status, e.target.value)}
                    className="w-44"
                  >
                    <option value="">Assign admin...</option>
                    {admins.map((a: any) => (
                      <option key={a.id} value={a.id}>{a.full_name}</option>
                    ))}
                  </Select>
                  <Input
                    placeholder="Reply or resolution note..."
                    value={notes[t.id] ?? ""}
                    onChange={(e) => setNotes({ ...notes, [t.id]: e.target.value })}
                    className="flex-1 min-w-[200px]"
                  />
                  <Button size="md" variant="secondary" onClick={() => updateTicket(t.id, "in_progress")}>
                    In Progress
                  </Button>
                  <Button size="md" variant="primary" onClick={() => updateTicket(t.id, "resolved")}>
                    Mark Resolved
                  </Button>
                </div>
              </SectionCard>
            ))}
          </div>
        )
      ) : docsList.length === 0 ? (
        <EmptyState message="No uploaded documents to verify." />
      ) : (
        <>
          <div className="hidden md:block">
            <TableCard>
              <table className="w-full text-left text-[0.875rem]">
                <thead className="h-[2.5rem] bg-[var(--surface-muted)] border-b border-[var(--border)] text-[0.75rem] font-medium uppercase tracking-[0.04em] text-[var(--text-muted)]">
                  <tr>
                    <th className="px-4">Employee</th>
                    <th className="px-4">Document</th>
                    <th className="px-4">Type</th>
                    <th className="px-4">Status</th>
                    <th className="px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border)]">
                  {docsList.map((d: any) => (
                    <tr key={d.id} className="h-[2.75rem] hover:bg-[var(--surface-subtle)]/70">
                      <td className="px-4 font-medium text-[var(--text)]">{d.profiles?.full_name}</td>
                      <td className="px-4 text-[var(--text-secondary)]">{d.title}</td>
                      <td className="px-4 uppercase text-[0.75rem] text-[var(--text-muted)]">{d.doc_type.replace("_", " ")}</td>
                      <td className="px-4">
                        <Badge variant={d.verification_status === "verified" ? "primary" : d.verification_status === "pending" ? "warning" : "muted"}>
                          {d.verification_status}
                        </Badge>
                      </td>
                      <td className="px-4 text-right">
                        {d.verification_status === "pending" ? (
                          <div className="inline-flex gap-1.5">
                            <Button size="sm" variant="danger" onClick={() => verifyDoc(d.id, "rejected")}>Reject</Button>
                            <Button size="sm" variant="primary" onClick={() => verifyDoc(d.id, "verified")}>Verify</Button>
                          </div>
                        ) : (
                          <span className="text-[0.75rem] text-[var(--text-muted)]">Verified</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </TableCard>
          </div>
          <div className="md:hidden space-y-3">
            {docsList.map((d: any) => (
              <div key={d.id} className="rounded-[0.75rem] border border-[var(--border)] bg-[var(--surface)] p-4 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-[0.875rem] font-semibold text-[var(--text)] truncate">{d.profiles?.full_name}</div>
                    <div className="text-[0.75rem] text-[var(--text-muted)] truncate mt-0.5">{d.title}</div>
                  </div>
                  <Badge variant={d.verification_status === "verified" ? "primary" : d.verification_status === "pending" ? "warning" : "muted"}>
                    {d.verification_status}
                  </Badge>
                </div>
                {d.verification_status === "pending" && (
                  <div className="grid grid-cols-2 gap-2">
                    <Button size="sm" variant="danger" onClick={() => verifyDoc(d.id, "rejected")}>Reject</Button>
                    <Button size="sm" variant="primary" onClick={() => verifyDoc(d.id, "verified")}>Verify</Button>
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
