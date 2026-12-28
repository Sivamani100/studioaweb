"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { formatIstDateTime } from "@/lib/time";
import {
  Badge,
  Button,
  EmptyState,
  ErrorState,
  Field,
  Input,
  SectionCard,
  Select,
  Textarea,
  useToast,
} from "@/components/ui";

export function AnnouncementsClient({ adminProfile, policies, branches, acks }: any) {
  const router = useRouter();
  const supabase = createClient();
  const { toast } = useToast();
  const [form, setForm] = useState({ title: "", kind: "announcement", body_markdown: "", branch_id: "", requires_ack: false });
  const [notice, setNotice] = useState<{ type: "info" | "error"; text: string } | null>(null);
  const [list, setList] = useState<any[]>(policies);
  const [busy, setBusy] = useState(false);
  const [, startTransition] = useTransition();

  useEffect(() => {
    setList(policies);
  }, [policies]);

  useEffect(() => {
    if (!notice) return;
    toast({ message: notice.text, tone: notice.type === "error" ? "error" : "info" });
    setNotice(null);
  }, [notice, toast]);

  async function publish(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const { data, error } = await supabase
      .from("policies_announcements")
      .insert({
        org_id: adminProfile.org_id,
        branch_id: form.branch_id || null,
        kind: form.kind,
        title: form.title.trim(),
        body_markdown: form.body_markdown.trim(),
        requires_ack: form.requires_ack,
        published_by: adminProfile.id,
      })
      .select("*, branches(name)")
      .single();
    setBusy(false);
    if (error) {
      setNotice({ type: "error", text: error.message });
      return;
    }
    if (data) setList((prev) => [data, ...prev]);
    setForm({ title: "", kind: "announcement", body_markdown: "", branch_id: "", requires_ack: false });
    toast({ message: "Published notice to staff.", tone: "success" });
    startTransition(() => router.refresh());
  }

  return (
    <div className="space-y-7">
      <SectionCard title="Publish Notice or Company Policy" subtitle="Visible on the staff mobile app immediately">
        <form onSubmit={publish} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <Field label="Title">
              <Input required placeholder="Notice heading" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
            </Field>
            <Field label="Category">
              <Select value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value })}>
                <option value="announcement">Announcement</option>
                <option value="policy">Company Policy</option>
              </Select>
            </Field>
            <Field label="Audience">
              <Select value={form.branch_id} onChange={(e) => setForm({ ...form, branch_id: e.target.value })}>
                <option value="">All Branches</option>
                {branches.map((b: any) => <option key={b.id} value={b.id}>{b.name}</option>)}
              </Select>
            </Field>
          </div>
          <Field label="Message">
            <Textarea required rows={3} placeholder="Write message for employees..." value={form.body_markdown} onChange={(e) => setForm({ ...form, body_markdown: e.target.value })} />
          </Field>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="flex items-center gap-2 text-[0.75rem] text-[var(--text-secondary)]">
              <input
                type="checkbox"
                checked={form.requires_ack}
                onChange={(e) => setForm({ ...form, requires_ack: e.target.checked })}
                className="h-4 w-4 accent-[var(--primary)]"
              />
              Require worker acknowledgement
            </label>
            <Button type="submit" variant="primary" loading={busy}>
              Publish Notice
            </Button>
          </div>
        </form>
      </SectionCard>

      {list.length === 0 ? (
        <EmptyState message="No notices or policies published yet." />
      ) : (
        <div className="space-y-3">
          {list.map((p: any) => {
            const ackCount = acks.filter((a: any) => a.policy_id === p.id && a.accepted_at).length;
            return (
              <SectionCard key={p.id} contentClassName="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-[0.875rem] font-semibold text-[var(--text)]">{p.title}</div>
                  <div className="flex items-center gap-1.5">
                    <Badge variant="neutral">{p.kind === "policy" ? "Policy" : "Notice"}</Badge>
                    <Badge variant="muted">{p.branches?.name || "All Branches"}</Badge>
                    {p.requires_ack && <Badge variant="primary" showIcon>{ackCount} acknowledged</Badge>}
                  </div>
                </div>
                <p className="text-[0.875rem] text-[var(--text-secondary)]">{p.body_markdown}</p>
                <div className="text-[0.75rem] text-[var(--text-muted)]">Published {formatIstDateTime(p.published_at)}</div>
              </SectionCard>
            );
          })}
        </div>
      )}
    </div>
  );
}
