"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { AttendanceModes, parseAttendanceModes } from "@/lib/attendance-modes";
import { formatDisplayDate, formatIstDateTime, formatShiftTiming } from "@/lib/time";
import { OfficeMapPicker } from "@/components/OfficeMapPicker";
import { AlertTriangle, CheckSquare, Crosshair, Lock, MapPin, Pencil, QrCode, ScanLine, Search, ShieldAlert, Tablet, Trash2 } from "lucide-react";
import {
  Badge,
  Button,
  ConfirmDialog,
  ErrorState,
  Field,
  Input,
  ListRow,
  SectionCard,
  SegmentedTabs,
  Select,
  TableCard,
  Textarea,
  Toggle,
  useToast,
} from "@/components/ui";

const ACTION_LABELS: Record<string, string> = {
  "admin.bootstrap": "Created Main Admin account",
  "user.approve": "Approved worker",
  "user.reject": "Rejected worker",
  "user.update": "Edited worker details",
  "users.bulk_csv_invite": "Invited workers from CSV",
  "leave.approve": "Approved leave request",
  "attendance.manual_insert": "Marked attendance manually",
  "attendance.manual_update": "Updated attendance manually",
  "face.reset": "Reset worker face enrollment",
  "org.attendance_modes_update": "Updated enabled attendance modes",
  "attendance.office_qr": "Office Entrance QR check-in",
  "security.mock_gps_blocked": "Blocked fake/mock GPS attempt",
  "security.impossible_travel": "Blocked impossible travel GPS jump",
};

export function SettingsClient({
  adminProfile,
  org,
  branches,
  locations,
  shifts,
  holidays,
  policies,
  kiosks,
  delegations,
  managers,
  auditLogs,
}: any) {
  const router = useRouter();
  const supabase = createClient();
  const { toast } = useToast();
  const [tab, setTab] = useState<
    "company" | "locations" | "shifts" | "holidays" | "policies" | "kiosks" | "delegations" | "audit"
  >("company");
  const [notice, setNotice] = useState<{ type: "info" | "error"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [modesBusy, setModesBusy] = useState(false);
  const [locList, setLocList] = useState<any[]>(locations);
  const [deleteLocTarget, setDeleteLocTarget] = useState<any | null>(null);
  const [, startTransition] = useTransition();

  const isSuperAdmin = adminProfile?.role === "super_admin";
  const [modes, setModes] = useState<AttendanceModes>(() => parseAttendanceModes(org?.attendance_modes));

  useEffect(() => {
    setLocList(locations);
  }, [locations]);

  useEffect(() => {
    setModes(parseAttendanceModes(org?.attendance_modes));
  }, [org?.attendance_modes]);

  useEffect(() => {
    if (!notice) return;
    toast({ message: notice.text, tone: notice.type === "error" ? "error" : "info" });
    setNotice(null);
  }, [notice, toast]);

  const [delForm, setDelForm] = useState({
    delegator_id: managers?.[0]?.id ?? "",
    delegate_id: managers?.[1]?.id ?? managers?.[0]?.id ?? "",
    scope: "all",
    start_date: new Date().toISOString().slice(0, 10),
    end_date: new Date(Date.now() + 7 * 86400 * 1000).toISOString().slice(0, 10),
    reason: "",
  });

  const [orgForm, setOrgForm] = useState({
    name: org?.name ?? "",
    registered_address: org?.registered_address ?? "",
    contact_email: org?.contact_email ?? "",
    hr_contact_email: org?.hr_contact_email ?? "",
    hr_contact_phone: org?.hr_contact_phone ?? "",
    gstin: org?.gstin ?? "",
    default_language: org?.default_language ?? "en",
  });

  const firstLoc = locations?.[0];
  const [editingLocId, setEditingLocId] = useState<string | null>(null);
  const [placeQuery, setPlaceQuery] = useState("");
  const [locForm, setLocForm] = useState({
    branch_id: branches[0]?.id ?? "",
    name: "",
    address: "",
    latitude: firstLoc ? String(firstLoc.latitude) : "17.4435",
    longitude: firstLoc ? String(firstLoc.longitude) : "78.3772",
    radius_meters: "120",
  });

  const [shiftForm, setShiftForm] = useState({
    name: "",
    shift_type: "flexible",
    start_time: "09:30",
    end_time: "18:30",
    split_start_2: "16:00",
    split_end_2: "20:00",
    flex_window_start: "08:00",
    flex_window_end: "20:00",
    grace_minutes: "15",
    full_day_minutes: "480",
    half_day_minutes: "240",
  });

  const [holidayForm, setHolidayForm] = useState({ holiday_date: "", name: "", branch_id: "" });
  const [policyForm, setPolicyForm] = useState({
    title: "",
    kind: "announcement",
    body_markdown: "",
    requires_ack: false,
    branch_id: "",
  });
  const [kioskForm, setKioskForm] = useState({
    name: "",
    device_code: "",
    branch_id: branches[0]?.id ?? "",
    location_id: locations[0]?.id ?? "",
  });

  async function saveOrg(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const { error } = await supabase.from("organizations").update(orgForm).eq("id", org.id);
    setBusy(false);
    setNotice(error ? { type: "error", text: error.message } : { type: "info", text: "Company details saved." });
    startTransition(() => router.refresh());
  }

  function toggleMode(key: keyof AttendanceModes, checked: boolean) {
    if (!isSuperAdmin) return;
    const next = { ...modes, [key]: checked };
    if (!next.gps_face && !next.qr_scan && !next.manual && !next.kiosk && !next.office_qr) {
      toast({ message: "At least one attendance mode must stay active.", tone: "error" });
      return;
    }
    setModes(next);
  }

  async function saveAttendanceModes() {
    if (!isSuperAdmin) {
      toast({ message: "Only the Super Admin can change active attendance modes.", tone: "error" });
      return;
    }
    setModesBusy(true);
    setNotice(null);
    const { error } = await supabase.from("organizations").update({ attendance_modes: modes }).eq("id", org.id);
    if (!error) {
      await supabase.from("audit_logs").insert({
        org_id: adminProfile.org_id,
        actor_id: adminProfile.id,
        action: "org.attendance_modes_update",
        entity_type: "organizations",
        entity_id: org.id,
        new_values: modes,
      });
      toast({ message: "Attendance modes updated across admin console and staff app.", tone: "success" });
      setNotice({ type: "info", text: "Attendance modes saved." });
    } else {
      setNotice({ type: "error", text: error.message });
    }
    setModesBusy(false);
    startTransition(() => router.refresh());
  }

  async function saveLocation(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setNotice(null);
    const payload = {
      branch_id: locForm.branch_id,
      name: locForm.name.trim(),
      address: locForm.address.trim() || null,
      latitude: Number(locForm.latitude),
      longitude: Number(locForm.longitude),
      radius_meters: Math.max(20, Math.min(5000, Number(locForm.radius_meters) || 120)),
    };

    const { data, error } = editingLocId
      ? await supabase.from("locations").update(payload).eq("id", editingLocId).select("*, branches(name)").single()
      : await supabase
          .from("locations")
          .insert({
            org_id: adminProfile.org_id,
            ...payload,
            is_active: true,
          })
          .select("*, branches(name)")
          .single();

    setBusy(false);
    if (error) {
      setNotice({ type: "error", text: error.message });
      return;
    }

    if (editingLocId && data) {
      setLocList((prev) => prev.map((item) => (item.id === editingLocId ? data : item)));
    } else if (!editingLocId && data) {
      setLocList((prev) => [...prev, data]);
    }

    setNotice({ type: "info", text: editingLocId ? "Office pin updated on map." : "New office pin added." });
    if (!editingLocId) {
      setLocForm({ ...locForm, name: "", address: "" });
    } else {
      setEditingLocId(null);
      setLocForm({ ...locForm, name: "", address: "", radius_meters: "120" });
    }
    startTransition(() => router.refresh());
  }

  function startEditingLocation(loc: any) {
    setEditingLocId(loc.id);
    setLocForm({
      branch_id: loc.branch_id,
      name: loc.name ?? "",
      address: loc.address ?? "",
      latitude: String(loc.latitude),
      longitude: String(loc.longitude),
      radius_meters: String(loc.radius_meters ?? 120),
    });
    setNotice({ type: "info", text: `Editing "${loc.name}". Click map or drag pin to reposition.` });
  }

  function cancelEditingLocation() {
    setEditingLocId(null);
    setLocForm({ ...locForm, name: "", address: "", radius_meters: "120" });
    setNotice(null);
  }

  function useCurrentGps() {
    if (!navigator.geolocation) {
      setNotice({ type: "error", text: "GPS is not supported in this browser." });
      return;
    }
    setNotice({ type: "info", text: "Detecting current GPS coordinates..." });
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocForm((prev) => ({
          ...prev,
          latitude: pos.coords.latitude.toFixed(6),
          longitude: pos.coords.longitude.toFixed(6),
        }));
        setNotice({ type: "info", text: "Pin moved to your current GPS position." });
      },
      () => {
        setNotice({ type: "error", text: "Could not access GPS. Click directly on the map instead." });
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }

  async function searchPlaceOnMap() {
    const q = placeQuery.trim();
    if (!q) return;
    setNotice({ type: "info", text: "Searching map location..." });
    try {
      const res = await fetch(`https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(q)}`);
      const data = await res.json();
      if (!Array.isArray(data) || data.length === 0) {
        setNotice({ type: "error", text: "Location not found. Click directly on the map to set the pin." });
        return;
      }
      const hit = data[0];
      setLocForm((prev) => ({
        ...prev,
        latitude: Number(hit.lat).toFixed(6),
        longitude: Number(hit.lon).toFixed(6),
        address: prev.address || hit.display_name?.split(",").slice(0, 3).join(", ") || "",
      }));
      setNotice({ type: "info", text: `Moved map pin to: ${hit.display_name}` });
    } catch {
      setNotice({ type: "error", text: "Place lookup unavailable. Click on the map directly." });
    }
  }

  async function toggleLocation(loc: any) {
    setLocList((prev) => prev.map((item) => (item.id === loc.id ? { ...item, is_active: !loc.is_active } : item)));
    await supabase.from("locations").update({ is_active: !loc.is_active }).eq("id", loc.id);
    startTransition(() => router.refresh());
  }

  async function confirmDeleteLocation() {
    if (!deleteLocTarget) return;
    const target = deleteLocTarget;
    setBusy(true);
    setNotice(null);

    const { error } = await supabase.from("locations").delete().eq("id", target.id);
    setBusy(false);

    if (error) {
      setDeleteLocTarget(null);
      setNotice({ type: "error", text: `Could not delete "${target.name}": ${error.message}` });
      return;
    }

    const remaining = locList.filter((item) => item.id !== target.id);
    setLocList(remaining);
    if (editingLocId === target.id) {
      cancelEditingLocation();
    }
    if (kioskForm.location_id === target.id) {
      setKioskForm((prev) => ({ ...prev, location_id: remaining[0]?.id ?? "" }));
    }
    setDeleteLocTarget(null);

    await supabase.from("audit_logs").insert({
      org_id: adminProfile.org_id,
      actor_id: adminProfile.id,
      action: "location.delete",
      entity_type: "location",
      entity_id: target.id,
      old_values: { name: target.name, latitude: target.latitude, longitude: target.longitude, radius_meters: target.radius_meters },
    });

    toast({ message: `Deleted office pin "${target.name}".`, tone: "success" });
    startTransition(() => router.refresh());
  }

  async function addShift(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const { error } = await supabase.from("shifts").insert({
      org_id: adminProfile.org_id,
      name: shiftForm.name,
      shift_type: shiftForm.shift_type,
      start_time: shiftForm.start_time,
      end_time: shiftForm.end_time,
      split_start_2: shiftForm.shift_type === "split" ? shiftForm.split_start_2 : null,
      split_end_2: shiftForm.shift_type === "split" ? shiftForm.split_end_2 : null,
      flex_window_start: shiftForm.shift_type === "flexible" ? shiftForm.flex_window_start : null,
      flex_window_end: shiftForm.shift_type === "flexible" ? shiftForm.flex_window_end : null,
      grace_minutes: Number(shiftForm.grace_minutes),
      full_day_minutes: Number(shiftForm.full_day_minutes),
      half_day_minutes: Number(shiftForm.half_day_minutes),
    });
    setBusy(false);
    setNotice(error ? { type: "error", text: error.message } : { type: "info", text: "Shift created." });
    if (!error) setShiftForm({ ...shiftForm, name: "" });
    startTransition(() => router.refresh());
  }

  async function addHoliday(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const { error } = await supabase.from("holidays").insert({
      org_id: adminProfile.org_id,
      branch_id: holidayForm.branch_id || null,
      holiday_date: holidayForm.holiday_date,
      name: holidayForm.name,
    });
    setBusy(false);
    setNotice(error ? { type: "error", text: error.message } : { type: "info", text: "Holiday added." });
    if (!error) setHolidayForm({ holiday_date: "", name: "", branch_id: "" });
    startTransition(() => router.refresh());
  }

  async function addPolicy(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const { error } = await supabase.from("policies_announcements").insert({
      org_id: adminProfile.org_id,
      branch_id: policyForm.branch_id || null,
      kind: policyForm.kind,
      title: policyForm.title,
      body_markdown: policyForm.body_markdown,
      requires_ack: policyForm.requires_ack,
      published_by: adminProfile.id,
    });
    setBusy(false);
    setNotice(error ? { type: "error", text: error.message } : { type: "info", text: "Notice published." });
    if (!error) setPolicyForm({ title: "", kind: "announcement", body_markdown: "", requires_ack: false, branch_id: "" });
    startTransition(() => router.refresh());
  }

  async function addKiosk(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const { error } = await supabase.from("kiosk_devices").insert({
      org_id: adminProfile.org_id,
      branch_id: kioskForm.branch_id,
      location_id: kioskForm.location_id,
      name: kioskForm.name,
      device_code: kioskForm.device_code.toUpperCase(),
      registered_by: adminProfile.id,
    });
    setBusy(false);
    setNotice(error ? { type: "error", text: error.message } : { type: "info", text: "Gate kiosk registered." });
    if (!error) setKioskForm({ ...kioskForm, name: "", device_code: "" });
    startTransition(() => router.refresh());
  }

  const parsedLat = Number(locForm.latitude) || 17.4435;
  const parsedLng = Number(locForm.longitude) || 78.3772;
  const parsedRadius = Number(locForm.radius_meters) || 120;

  return (
    <div className="space-y-6">
      <SegmentedTabs
        value={tab}
        onChange={setTab}
        tabs={[
          { id: "company", label: "Company Info" },
          { id: "locations", label: "Map Pins", count: locList.length },
          { id: "shifts", label: "Shifts", count: shifts.length },
          { id: "holidays", label: "Holidays", count: holidays.length },
          { id: "policies", label: "Notices", count: policies.length },
          { id: "kiosks", label: "Kiosks", count: kiosks.length },
          { id: "delegations", label: "Delegation", count: delegations?.length ?? 0 },
          { id: "audit", label: "Audit Log", count: auditLogs.length },
        ]}
      />

      {tab === "company" && (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 items-start">
          <SectionCard
            title="Attendance Modes"
            subtitle="Choose how staff and managers can record attendance. Changes apply to the staff mobile app and admin console."
            action={
              isSuperAdmin ? (
                <Badge variant="primary" showIcon>Super Admin Control</Badge>
              ) : (
                <Badge variant="warning" showIcon>Super Admin Only</Badge>
              )
            }
          >
            {!isSuperAdmin && (
              <div className="mb-4 flex items-center gap-2.5 rounded-[0.5rem] border border-[var(--border)] bg-[var(--accent-soft)] px-3.5 py-2.5 text-[0.875rem] text-[var(--accent-text)]">
                <Lock className="h-4 w-4 shrink-0" />
                <span>Only the Owner / Main Admin (Super Admin) can turn attendance modes on or off.</span>
              </div>
            )}

            <div className="divide-y divide-[var(--border)]">
              <div className="py-4 flex items-center justify-between gap-4">
                <div className="flex items-start gap-3">
                  <div className="mt-0.5 h-8 w-8 rounded-[0.5rem] bg-[var(--primary-soft)] text-[var(--link)] flex items-center justify-center shrink-0">
                    <MapPin className="h-4 w-4" />
                  </div>
                  <div>
                    <div className="text-[0.875rem] font-medium text-[var(--text)]">GPS + Live Face Recognition</div>
                    <div className="text-[0.8125rem] text-[var(--text-muted)] mt-0.5">
                      Staff check in from their phone within the office radius with a live blink &amp; face scan.
                    </div>
                  </div>
                </div>
                <Toggle
                  checked={modes.gps_face}
                  disabled={!isSuperAdmin || modesBusy}
                  onChange={() => toggleMode("gps_face", !modes.gps_face)}
                  label="GPS + Live Face Recognition"
                />
              </div>

              <div className="py-4 flex items-center justify-between gap-4">
                <div className="flex items-start gap-3">
                  <div className="mt-0.5 h-8 w-8 rounded-[0.5rem] bg-[var(--primary-soft)] text-[var(--link)] flex items-center justify-center shrink-0">
                    <QrCode className="h-4 w-4" />
                  </div>
                  <div>
                    <div className="text-[0.875rem] font-medium text-[var(--text)]">Unique QR Badge Scan</div>
                    <div className="text-[0.8125rem] text-[var(--text-muted)] mt-0.5">
                      Every employee gets a unique QR badge in the app; admins &amp; managers scan it to mark in/out.
                    </div>
                  </div>
                </div>
                <Toggle
                  checked={modes.qr_scan}
                  disabled={!isSuperAdmin || modesBusy}
                  onChange={() => toggleMode("qr_scan", !modes.qr_scan)}
                  label="Unique QR Badge Scan"
                />
              </div>

              <div className="py-4 flex items-center justify-between gap-4">
                <div className="flex items-start gap-3">
                  <div className="mt-0.5 h-8 w-8 rounded-[0.5rem] bg-[var(--primary-soft)] text-[var(--link)] flex items-center justify-center shrink-0">
                    <CheckSquare className="h-4 w-4" />
                  </div>
                  <div>
                    <div className="text-[0.875rem] font-medium text-[var(--text)]">Manual Roll-Call &amp; Bulk Mark</div>
                    <div className="text-[0.8125rem] text-[var(--text-muted)] mt-0.5">
                      Admins select and mark staff Present, Late, Half Day, or Absent directly from Daily Attendance.
                    </div>
                  </div>
                </div>
                <Toggle
                  checked={modes.manual}
                  disabled={!isSuperAdmin || modesBusy}
                  onChange={() => toggleMode("manual", !modes.manual)}
                  label="Manual Roll-Call & Bulk Mark"
                />
              </div>

              <div className="py-4 flex items-center justify-between gap-4">
                <div className="flex items-start gap-3">
                  <div className="mt-0.5 h-8 w-8 rounded-[0.5rem] bg-[var(--primary-soft)] text-[var(--link)] flex items-center justify-center shrink-0">
                    <Tablet className="h-4 w-4" />
                  </div>
                  <div>
                    <div className="text-[0.875rem] font-medium text-[var(--text)]">Gate Kiosk Tablet</div>
                    <div className="text-[0.8125rem] text-[var(--text-muted)] mt-0.5">
                      Shared entrance terminal where staff enter their employee code and scan their face.
                    </div>
                  </div>
                </div>
                <Toggle
                  checked={modes.kiosk}
                  disabled={!isSuperAdmin || modesBusy}
                  onChange={() => toggleMode("kiosk", !modes.kiosk)}
                  label="Gate Kiosk Tablet"
                />
              </div>

              <div className="py-4 flex items-center justify-between gap-4">
                <div className="flex items-start gap-3">
                  <div className="mt-0.5 h-8 w-8 rounded-[0.5rem] bg-[var(--primary-soft)] text-[var(--link)] flex items-center justify-center shrink-0">
                    <ScanLine className="h-4 w-4" />
                  </div>
                  <div>
                    <div className="text-[0.875rem] font-medium text-[var(--text)]">Office Entrance QR Display</div>
                    <div className="text-[0.8125rem] text-[var(--text-muted)] mt-0.5">
                      Display a live 60-second rotating Office QR at reception; employees scan it with non-mocked GPS.
                    </div>
                  </div>
                </div>
                <Toggle
                  checked={modes.office_qr}
                  disabled={!isSuperAdmin || modesBusy}
                  onChange={() => toggleMode("office_qr", !modes.office_qr)}
                  label="Office Entrance QR Display"
                />
              </div>

              <div className="py-4 flex items-center justify-between gap-4">
                <div className="flex items-start gap-3">
                  <div className="mt-0.5 h-8 w-8 rounded-[0.5rem] bg-[var(--accent-soft)] text-[var(--accent-text)] flex items-center justify-center shrink-0">
                    <ShieldAlert className="h-4 w-4" />
                  </div>
                  <div>
                    <div className="text-[0.875rem] font-medium text-[var(--text)]">Anti-Screenshot QR Security Lock</div>
                    <div className="text-[0.8125rem] text-[var(--text-muted)] mt-0.5">
                      Block static QR screenshots; accept only single-use 90-second live refreshing QR codes.
                    </div>
                  </div>
                </div>
                <Toggle
                  checked={modes.strict_dynamic_qr}
                  disabled={!isSuperAdmin || modesBusy}
                  onChange={() => toggleMode("strict_dynamic_qr", !modes.strict_dynamic_qr)}
                  label="Anti-Screenshot QR Security Lock"
                />
              </div>
            </div>

            <div className="pt-5 mt-2 border-t border-[var(--border)] flex justify-end">
              <Button loading={modesBusy} disabled={!isSuperAdmin} onClick={saveAttendanceModes}>
                Save Attendance Modes
              </Button>
            </div>
          </SectionCard>

          <SectionCard title="Company Profile" subtitle="Displayed in the staff app and exports">
            <form onSubmit={saveOrg} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Field label="Company Name">
                  <Input value={orgForm.name} onChange={(e) => setOrgForm({ ...orgForm, name: e.target.value })} />
                </Field>
                <Field label="GST Number (Optional)">
                  <Input value={orgForm.gstin} onChange={(e) => setOrgForm({ ...orgForm, gstin: e.target.value })} className="font-mono" />
                </Field>
                <Field label="Primary Email">
                  <Input value={orgForm.contact_email} onChange={(e) => setOrgForm({ ...orgForm, contact_email: e.target.value })} />
                </Field>
                <Field label="HR Contact Email">
                  <Input value={orgForm.hr_contact_email} onChange={(e) => setOrgForm({ ...orgForm, hr_contact_email: e.target.value })} />
                </Field>
                <Field label="HR Contact Phone">
                  <Input value={orgForm.hr_contact_phone} onChange={(e) => setOrgForm({ ...orgForm, hr_contact_phone: e.target.value })} />
                </Field>
                <Field label="Default Language">
                  <Select value={orgForm.default_language} onChange={(e) => setOrgForm({ ...orgForm, default_language: e.target.value })}>
                    <option value="en">English</option>
                    <option value="te">Telugu</option>
                    <option value="hi">Hindi</option>
                  </Select>
                </Field>
              </div>
              <Field label="Registered Address">
                <Textarea rows={3} value={orgForm.registered_address} onChange={(e) => setOrgForm({ ...orgForm, registered_address: e.target.value })} />
              </Field>
              <div className="flex justify-end">
                <Button loading={busy} type="submit">Save Company Info</Button>
              </div>
            </form>
          </SectionCard>
        </div>
      )}

      {tab === "locations" && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
            <SectionCard
              title="Office Geofence Map"
              subtitle="Click anywhere on the map or drag the pin to set the check-in center"
              action={
                <Button size="sm" variant="secondary" onClick={useCurrentGps}>
                  <Crosshair className="h-3.5 w-3.5" /> Use My GPS
                </Button>
              }
              className="xl:col-span-7"
              contentClassName="space-y-4"
            >
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Search className="h-4 w-4 text-[var(--text-muted)] absolute left-3 top-[10px]" />
                  <Input
                    value={placeQuery}
                    onChange={(e) => setPlaceQuery(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        searchPlaceOnMap();
                      }
                    }}
                    placeholder="Search street, area, or city..."
                    className="pl-9"
                  />
                </div>
                <Button size="md" variant="secondary" onClick={searchPlaceOnMap}>Find on Map</Button>
              </div>

              <OfficeMapPicker
                latitude={parsedLat}
                longitude={parsedLng}
                radiusMeters={parsedRadius}
                locations={locList}
                selectedLocationId={editingLocId}
                onChangePin={(lat, lng) => setLocForm((prev) => ({ ...prev, latitude: String(lat), longitude: String(lng) }))}
                onSelectLocation={(loc) => startEditingLocation(loc)}
              />

              <div className="flex flex-wrap items-center justify-between gap-2 text-[0.75rem] text-[var(--text-muted)]">
                <span>Active geofence circle: {parsedRadius}m radius</span>
                <span>Click any saved dot to load &amp; edit</span>
              </div>
            </SectionCard>

            <SectionCard
              title={editingLocId ? "Edit Office Pin" : "Add Office Pin"}
              subtitle="Set location name, branch, and check-in radius"
              action={
                editingLocId && (
                  <Button size="sm" variant="ghost" onClick={cancelEditingLocation}>New Pin</Button>
                )
              }
              className="xl:col-span-5"
            >
              <form onSubmit={saveLocation} className="space-y-4">
                <Field label="Office Branch">
                  <Select value={locForm.branch_id} onChange={(e) => setLocForm({ ...locForm, branch_id: e.target.value })}>
                    {branches.map((b: any) => <option key={b.id} value={b.id}>{b.name}</option>)}
                  </Select>
                </Field>
                <Field label="Location Name">
                  <Input required placeholder="e.g. Main Gate" value={locForm.name} onChange={(e) => setLocForm({ ...locForm, name: e.target.value })} />
                </Field>
                <Field label="Address / Landmark">
                  <Input placeholder="Optional address" value={locForm.address} onChange={(e) => setLocForm({ ...locForm, address: e.target.value })} />
                </Field>
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Latitude">
                    <Input required value={locForm.latitude} onChange={(e) => setLocForm({ ...locForm, latitude: e.target.value })} className="font-mono text-[0.75rem]" />
                  </Field>
                  <Field label="Longitude">
                    <Input required value={locForm.longitude} onChange={(e) => setLocForm({ ...locForm, longitude: e.target.value })} className="font-mono text-[0.75rem]" />
                  </Field>
                </div>
                <Field label={`Allowed Radius (${parsedRadius} meters)`}>
                  <input
                    type="range"
                    min={20}
                    max={1000}
                    step={10}
                    value={Math.min(1000, Math.max(20, parsedRadius))}
                    onChange={(e) => setLocForm({ ...locForm, radius_meters: e.target.value })}
                    className="w-full accent-[var(--primary)] mb-2"
                  />
                  <div className="flex items-center gap-2">
                    <Input
                      required
                      type="number"
                      min={20}
                      max={5000}
                      value={locForm.radius_meters}
                      onChange={(e) => setLocForm({ ...locForm, radius_meters: e.target.value })}
                      className="w-28"
                    />
                    <span className="text-[0.75rem] text-[var(--text-muted)]">meters (recommended 100–150m)</span>
                  </div>
                </Field>
                <div className="flex justify-end gap-2 pt-1">
                  {editingLocId && <Button variant="secondary" onClick={cancelEditingLocation}>Cancel</Button>}
                  <Button loading={busy} type="submit">
                    {editingLocId ? "Update Pin" : "Save Office Pin"}
                  </Button>
                </div>
              </form>
            </SectionCard>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {locList.map((l: any) => (
              <SectionCard key={l.id} className={editingLocId === l.id ? "border-[var(--primary)] bg-[var(--surface-subtle)]" : ""}>
                <div className="flex items-center justify-between gap-4">
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <MapPin className="h-4 w-4 text-[var(--primary)] shrink-0" />
                      <span className="text-[0.875rem] font-semibold text-[var(--text)] truncate">{l.name}</span>
                    </div>
                    <div className="text-[0.75rem] text-[var(--text-secondary)]">
                      {l.branches?.name} · {l.radius_meters}m radius
                    </div>
                    <div className="font-mono text-[0.75rem] text-[var(--text-muted)]">
                      {Number(l.latitude).toFixed(5)}, {Number(l.longitude).toFixed(5)}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <Button size="sm" variant="secondary" onClick={() => startEditingLocation(l)}>
                      <Pencil className="h-3.5 w-3.5" /> Edit Pin
                    </Button>
                    <Button size="sm" variant="danger" onClick={() => setDeleteLocTarget(l)}>
                      <Trash2 className="h-3.5 w-3.5" /> Delete
                    </Button>
                    <Toggle checked={Boolean(l.is_active)} onChange={() => toggleLocation(l)} label="Toggle location active" />
                  </div>
                </div>
              </SectionCard>
            ))}
          </div>
        </div>
      )}

      {tab === "shifts" && (
        <div className="space-y-5">
          <SectionCard title="Create Work Shift">
            <form onSubmit={addShift} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                <Field label="Shift Name">
                  <Input required placeholder="e.g. Morning" value={shiftForm.name} onChange={(e) => setShiftForm({ ...shiftForm, name: e.target.value })} />
                </Field>
                <Field label="Type">
                  <Select value={shiftForm.shift_type} onChange={(e) => setShiftForm({ ...shiftForm, shift_type: e.target.value })}>
                    <option value="flexible">Flexible</option>
                    <option value="fixed">Fixed</option>
                    <option value="night">Night</option>
                    <option value="split">Split</option>
                    <option value="rotating">Rotating</option>
                  </Select>
                </Field>
                <Field label="Start Time">
                  <Input type="time" value={shiftForm.start_time} onChange={(e) => setShiftForm({ ...shiftForm, start_time: e.target.value })} />
                </Field>
                <Field label="End Time">
                  <Input type="time" value={shiftForm.end_time} onChange={(e) => setShiftForm({ ...shiftForm, end_time: e.target.value })} />
                </Field>
                <Field label="Grace Minutes">
                  <Input type="number" value={shiftForm.grace_minutes} onChange={(e) => setShiftForm({ ...shiftForm, grace_minutes: e.target.value })} />
                </Field>
              </div>
              {shiftForm.shift_type === "split" && (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <Field label="Part 2 Start Time">
                    <Input type="time" value={shiftForm.split_start_2} onChange={(e) => setShiftForm({ ...shiftForm, split_start_2: e.target.value })} />
                  </Field>
                  <Field label="Part 2 End Time">
                    <Input type="time" value={shiftForm.split_end_2} onChange={(e) => setShiftForm({ ...shiftForm, split_end_2: e.target.value })} />
                  </Field>
                </div>
              )}
              <div className="flex justify-end">
                <Button loading={busy} type="submit">Add Shift</Button>
              </div>
            </form>
          </SectionCard>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {shifts.map((s: any) => (
              <SectionCard key={s.id} contentClassName="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[0.9375rem] font-semibold text-[var(--text)]">{s.name}</span>
                  <Badge variant="neutral">{s.shift_type}</Badge>
                </div>
                <div className="text-[0.875rem] text-[var(--secondary)] tabular-nums">
                  {formatShiftTiming(s)} · Grace: {s.grace_minutes} mins · Full day: {Math.round(s.full_day_minutes / 60)}h
                </div>
              </SectionCard>
            ))}
          </div>
        </div>
      )}

      {tab === "holidays" && (
        <div className="space-y-5">
          <SectionCard title="Add Paid Holiday">
            <form onSubmit={addHoliday} className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
              <Field label="Date">
                <Input required type="date" value={holidayForm.holiday_date} onChange={(e) => setHolidayForm({ ...holidayForm, holiday_date: e.target.value })} />
              </Field>
              <Field label="Holiday Name">
                <Input required placeholder="e.g. Republic Day" value={holidayForm.name} onChange={(e) => setHolidayForm({ ...holidayForm, name: e.target.value })} />
              </Field>
              <Field label="Branch">
                <Select value={holidayForm.branch_id} onChange={(e) => setHolidayForm({ ...holidayForm, branch_id: e.target.value })}>
                  <option value="">All Branches</option>
                  {branches.map((b: any) => <option key={b.id} value={b.id}>{b.name}</option>)}
                </Select>
              </Field>
              <Button loading={busy} size="md" type="submit">Add Holiday</Button>
            </form>
          </SectionCard>

          <SectionCard title={`Holiday Calendar (${holidays.length})`}>
            {holidays.map((h: any) => (
              <ListRow key={h.id} label={h.name} value={formatDisplayDate(h.holiday_date)} />
            ))}
          </SectionCard>
        </div>
      )}

      {tab === "policies" && (
        <div className="space-y-5">
          <SectionCard title="Publish Notice or Rule">
            <form onSubmit={addPolicy} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <Field label="Title">
                  <Input required placeholder="Title" value={policyForm.title} onChange={(e) => setPolicyForm({ ...policyForm, title: e.target.value })} />
                </Field>
                <Field label="Category">
                  <Select value={policyForm.kind} onChange={(e) => setPolicyForm({ ...policyForm, kind: e.target.value })}>
                    <option value="announcement">Announcement</option>
                    <option value="policy">Policy</option>
                  </Select>
                </Field>
                <Field label="Audience">
                  <Select value={policyForm.branch_id} onChange={(e) => setPolicyForm({ ...policyForm, branch_id: e.target.value })}>
                    <option value="">All Staff</option>
                    {branches.map((b: any) => <option key={b.id} value={b.id}>{b.name}</option>)}
                  </Select>
                </Field>
              </div>
              <Field label="Message">
                <Textarea required rows={3} value={policyForm.body_markdown} onChange={(e) => setPolicyForm({ ...policyForm, body_markdown: e.target.value })} />
              </Field>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <label className="flex items-center gap-2 text-[0.75rem] text-[var(--text-secondary)]">
                  <input type="checkbox" checked={policyForm.requires_ack} onChange={(e) => setPolicyForm({ ...policyForm, requires_ack: e.target.checked })} className="h-4 w-4 accent-[var(--primary)]" />
                  Require acknowledgement
                </label>
                <Button loading={busy} type="submit">Publish Notice</Button>
              </div>
            </form>
          </SectionCard>
          <div className="space-y-3">
            {policies.map((p: any) => (
              <SectionCard key={p.id} title={p.title}>
                <p className="text-[0.875rem] text-[var(--text-secondary)]">{p.body_markdown}</p>
              </SectionCard>
            ))}
          </div>
        </div>
      )}

      {tab === "kiosks" && (
        <div className="space-y-5">
          <SectionCard title="Add Gate Kiosk">
            <form onSubmit={addKiosk} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
              <Field label="Tablet Name">
                <Input required placeholder="Name" value={kioskForm.name} onChange={(e) => setKioskForm({ ...kioskForm, name: e.target.value })} />
              </Field>
              <Field label="Device Code">
                <Input required placeholder="GATE-1" value={kioskForm.device_code} onChange={(e) => setKioskForm({ ...kioskForm, device_code: e.target.value })} className="font-mono" />
              </Field>
              <Field label="Branch">
                <Select value={kioskForm.branch_id} onChange={(e) => setKioskForm({ ...kioskForm, branch_id: e.target.value })}>
                  {branches.map((b: any) => <option key={b.id} value={b.id}>{b.name}</option>)}
                </Select>
              </Field>
              <Field label="Location">
                <Select value={kioskForm.location_id} onChange={(e) => setKioskForm({ ...kioskForm, location_id: e.target.value })}>
                  {locations.map((l: any) => <option key={l.id} value={l.id}>{l.name}</option>)}
                </Select>
              </Field>
              <Button loading={busy} size="md" type="submit">Add Tablet</Button>
            </form>
          </SectionCard>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {kiosks.map((k: any) => (
              <SectionCard key={k.id} contentClassName="space-y-1">
                <div className="text-[0.875rem] font-semibold text-[var(--text)]">{k.name} (<span className="font-mono">{k.device_code}</span>)</div>
                <div className="text-[0.75rem] text-[var(--text-secondary)]">{k.branches?.name} · {k.locations?.name}</div>
              </SectionCard>
            ))}
          </div>
        </div>
      )}

      {tab === "delegations" && (
        <div className="space-y-5">
          <SectionCard title="Approval Delegation">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setBusy(true);
                const { error } = await supabase.from("approval_delegations").insert({
                  org_id: adminProfile.org_id,
                  ...delForm,
                });
                setBusy(false);
                setNotice(error ? { type: "error", text: error.message } : { type: "info", text: "Delegation saved." });
                startTransition(() => router.refresh());
              }}
              className="space-y-4"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                <Field label="Delegator">
                  <Select value={delForm.delegator_id} onChange={(e) => setDelForm({ ...delForm, delegator_id: e.target.value })}>
                    {(managers ?? []).map((m: any) => <option key={m.id} value={m.id}>{m.full_name}</option>)}
                  </Select>
                </Field>
                <Field label="Delegate">
                  <Select value={delForm.delegate_id} onChange={(e) => setDelForm({ ...delForm, delegate_id: e.target.value })}>
                    {(managers ?? []).map((m: any) => <option key={m.id} value={m.id}>{m.full_name}</option>)}
                  </Select>
                </Field>
                <Field label="Scope">
                  <Select value={delForm.scope} onChange={(e) => setDelForm({ ...delForm, scope: e.target.value })}>
                    <option value="all">All Requests</option>
                    <option value="leave">Leave Only</option>
                    <option value="attendance">Attendance Only</option>
                    <option value="onboarding">Onboarding Only</option>
                  </Select>
                </Field>
                <Field label="From Date">
                  <Input type="date" value={delForm.start_date} onChange={(e) => setDelForm({ ...delForm, start_date: e.target.value })} />
                </Field>
                <Field label="To Date">
                  <Input type="date" value={delForm.end_date} onChange={(e) => setDelForm({ ...delForm, end_date: e.target.value })} />
                </Field>
              </div>
              <div className="flex justify-end">
                <Button loading={busy} type="submit">Save Delegation</Button>
              </div>
            </form>
          </SectionCard>

          <SectionCard title="Active Delegations">
            {(delegations ?? []).map((d: any) => (
              <ListRow
                key={d.id}
                label={
                  <span>
                    <span className="font-medium text-[var(--text)]">{d.delegator?.full_name}</span> →{" "}
                    <span className="font-medium text-[var(--primary)]">{d.delegate?.full_name}</span> ({d.scope})
                  </span>
                }
                value={`${formatDisplayDate(d.start_date)} – ${formatDisplayDate(d.end_date)}`}
              />
            ))}
          </SectionCard>
        </div>
      )}

      {tab === "audit" && (
        <TableCard title="Audit Log">
          <table className="w-full text-left text-[0.75rem]">
            <thead className="h-[2.5rem] bg-[var(--surface-muted)] border-b border-[var(--border)] text-[0.75rem] font-medium uppercase tracking-[0.04em] text-[var(--text-muted)]">
              <tr>
                <th className="px-4">Timestamp</th>
                <th className="px-4">Actor</th>
                <th className="px-4">Target</th>
                <th className="px-4">Action</th>
                <th className="px-4">Reason</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)] tabular-nums">
              {auditLogs.map((log: any) => (
                <tr key={log.id} className="h-[2.75rem] hover:bg-[var(--surface-subtle)]/70">
                  <td className="px-4 whitespace-nowrap text-[var(--text-muted)]">{formatIstDateTime(log.created_at)}</td>
                  <td className="px-4 font-medium text-[var(--text)]">{log.actor?.full_name ?? "System"}</td>
                  <td className="px-4 text-[var(--text-secondary)]">{log.target?.full_name ?? "—"}</td>
                  <td className="px-4">
                    <div className="inline-flex items-center gap-1.5">
                      <Badge variant="neutral">{ACTION_LABELS[log.action] ?? log.action}</Badge>
                      {log.is_self_action && (
                        <Badge variant="warning">
                          <AlertTriangle className="h-3 w-3 mr-1" /> Self Edit
                        </Badge>
                      )}
                    </div>
                  </td>
                  <td className="px-4 text-[var(--text-secondary)]">{log.reason || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableCard>
      )}

      <ConfirmDialog
        open={Boolean(deleteLocTarget)}
        onClose={() => setDeleteLocTarget(null)}
        onConfirm={confirmDeleteLocation}
        danger
        loading={busy}
        title={deleteLocTarget ? `Delete "${deleteLocTarget.name}"?` : "Delete Location?"}
        message={
          deleteLocTarget
            ? `Remove "${deleteLocTarget.name}" (${deleteLocTarget.radius_meters}m radius) permanently? Past check-in logs remain preserved, while any kiosk linked directly to this pin will also be removed.`
            : ""
        }
        confirmLabel="Delete Location"
      />
    </div>
  );
}
