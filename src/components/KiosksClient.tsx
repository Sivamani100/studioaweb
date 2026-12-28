"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { formatIstDateTime } from "@/lib/time";
import { Button, EmptyState, Field, Input, SectionCard, Select, Toggle, useToast } from "@/components/ui";

export function KiosksClient({ adminProfile, kiosks, branches, locations }: any) {
  const router = useRouter();
  const supabase = createClient();
  const { toast } = useToast();
  const [form, setForm] = useState({
    name: "",
    device_code: "",
    branch_id: branches[0]?.id ?? "",
    location_id: locations[0]?.id ?? "",
  });
  const [notice, setNotice] = useState<{ type: "info" | "error"; text: string } | null>(null);
  const [kioskList, setKioskList] = useState<any[]>(kiosks);
  const [busy, setBusy] = useState(false);
  const [, startTransition] = useTransition();

  useEffect(() => {
    setKioskList(kiosks);
  }, [kiosks]);

  useEffect(() => {
    if (!notice) return;
    toast({ message: notice.text, tone: notice.type === "error" ? "error" : "info" });
    setNotice(null);
  }, [notice, toast]);

  async function addKiosk(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const { data, error } = await supabase
      .from("kiosk_devices")
      .insert({
        org_id: adminProfile.org_id,
        branch_id: form.branch_id,
        location_id: form.location_id,
        name: form.name.trim(),
        device_code: form.device_code.trim().toUpperCase(),
        registered_by: adminProfile.id,
      })
      .select("*, branches(name), locations(name)")
      .single();
    setBusy(false);
    if (error) setNotice({ type: "error", text: error.message });
    else {
      if (data) setKioskList((prev) => [...prev, data]);
      setForm({ ...form, name: "", device_code: "" });
      setNotice({ type: "info", text: "Gate kiosk registered." });
      startTransition(() => router.refresh());
    }
  }

  async function toggle(kiosk: any, field: "is_active" | "is_locked") {
    const nextVal = !kiosk[field];
    setKioskList((prev) => prev.map((k) => (k.id === kiosk.id ? { ...k, [field]: nextVal } : k)));
    const { error } = await supabase.from("kiosk_devices").update({ [field]: nextVal }).eq("id", kiosk.id);
    if (error) {
      setKioskList((prev) => prev.map((k) => (k.id === kiosk.id ? { ...k, [field]: kiosk[field] } : k)));
      setNotice({ type: "error", text: error.message });
      return;
    }
    startTransition(() => router.refresh());
  }

  return (
    <div className="space-y-7">
      <SectionCard title="Register Gate Kiosk Tablet" subtitle="Shared tablets verify Employee ID + live face match">
        <form onSubmit={addKiosk} className="grid grid-cols-1 md:grid-cols-5 gap-3 items-end">
          <Field label="Device Name">
            <Input required placeholder="e.g. Main Gate" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </Field>
          <Field label="Device Code">
            <Input required placeholder="e.g. GATE-1" value={form.device_code} onChange={(e) => setForm({ ...form, device_code: e.target.value })} className="font-mono" />
          </Field>
          <Field label="Branch">
            <Select value={form.branch_id} onChange={(e) => setForm({ ...form, branch_id: e.target.value })}>
              {branches.map((b: any) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </Select>
          </Field>
          <Field label="Location">
            <Select value={form.location_id} onChange={(e) => setForm({ ...form, location_id: e.target.value })}>
              {locations.map((l: any) => <option key={l.id} value={l.id}>{l.name}</option>)}
            </Select>
          </Field>
          <Button type="submit" variant="primary" size="md" loading={busy}>Register Tablet</Button>
        </form>
      </SectionCard>

      {kioskList.length === 0 ? (
        <EmptyState message="No gate kiosk tablets registered yet." />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {kioskList.map((k: any) => (
            <SectionCard key={k.id}>
              <div className="flex items-center justify-between gap-4">
                <div>
                  <div className="text-[0.875rem] font-semibold text-[var(--text)]">
                    {k.name} <span className="font-mono text-[0.75rem] text-[var(--primary)]">({k.device_code})</span>
                  </div>
                  <div className="text-[0.75rem] text-[var(--text-secondary)] mt-0.5">
                    {k.branches?.name} · {k.locations?.name}
                  </div>
                  <div className="text-[0.75rem] text-[var(--text-muted)] mt-1">
                    Last seen: {formatIstDateTime(k.last_seen_at)}
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <Button size="sm" variant={k.is_locked ? "secondary" : "danger"} onClick={() => toggle(k, "is_locked")}>
                    {k.is_locked ? "Locked" : "Unlocked"}
                  </Button>
                  <Toggle checked={Boolean(k.is_active)} onChange={() => toggle(k, "is_active")} label="Toggle kiosk active" />
                </div>
              </div>
            </SectionCard>
          ))}
        </div>
      )}
    </div>
  );
}
