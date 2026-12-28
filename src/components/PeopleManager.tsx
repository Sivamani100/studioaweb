"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { downloadCsv } from "@/lib/time";
import { Download, Eye, Search, Upload, UserCog } from "lucide-react";
import {
  Avatar,
  Badge,
  Button,
  ConfirmDialog,
  Dialog,
  EmptyState,
  ErrorState,
  Field,
  Input,
  SectionCard,
  Select,
  TableCard,
  Textarea,
  useToast,
} from "@/components/ui";

const ROLE_OPTIONS = [
  { value: "employee", label: "Worker" },
  { value: "manager", label: "Team Manager" },
  { value: "branch_admin", label: "Branch Manager" },
  { value: "hr_admin", label: "HR Manager" },
  { value: "auditor", label: "Report Viewer" },
  { value: "admin", label: "Admin" },
  { value: "super_admin", label: "Owner / Main Admin" },
];

const ROLE_LABELS = Object.fromEntries(ROLE_OPTIONS.map((r) => [r.value, r.label]));

const STATUS_LABELS: Record<string, string> = {
  active: "Active",
  pending: "Waiting Approval",
  rejected: "Rejected",
  deactivated: "Deactivated",
};

export function PeopleManager({
  adminProfile,
  people,
  branches,
  departments,
  teams,
  designations,
  locations,
  empLocations,
}: any) {
  const router = useRouter();
  const supabase = createClient();
  const { toast } = useToast();

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [roleFilter, setRoleFilter] = useState("all");
  const [branchFilter, setBranchFilter] = useState("all");
  const [editing, setEditing] = useState<any | null>(null);
  const [confirmRisk, setConfirmRisk] = useState<{ title: string; message: string; danger: boolean } | null>(null);
  const [csvOpen, setCsvOpen] = useState(false);
  const [csvText, setCsvText] = useState("");
  const [notice, setNotice] = useState<{ type: "info" | "error"; text: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const [peopleList, setPeopleList] = useState<any[]>(people);
  const [, startTransition] = useTransition();

  useEffect(() => {
    setPeopleList(people);
  }, [people]);

  useEffect(() => {
    if (!notice) return;
    toast({ message: notice.text, tone: notice.type === "error" ? "error" : "info" });
    setNotice(null);
  }, [notice, toast]);

  const locByUser = useMemo(() => {
    const map = new Map<string, string[]>();
    for (const el of empLocations) {
      const list = map.get(el.user_id) ?? [];
      list.push(el.location_id);
      map.set(el.user_id, list);
    }
    return map;
  }, [empLocations]);

  const activeAdminCount = useMemo(
    () => peopleList.filter((p: any) => ["admin", "super_admin"].includes(p.role) && p.account_status === "active").length,
    [peopleList]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return peopleList.filter((p: any) => {
      if (statusFilter !== "all" && p.account_status !== statusFilter) return false;
      if (roleFilter !== "all" && p.role !== roleFilter) return false;
      if (branchFilter !== "all" && p.branch_id !== branchFilter) return false;
      if (!q) return true;
      return (
        p.full_name?.toLowerCase().includes(q) ||
        p.email?.toLowerCase().includes(q) ||
        p.employee_code?.toLowerCase().includes(q)
      );
    });
  }, [peopleList, search, statusFilter, roleFilter, branchFilter]);

  function requestSaveEdit() {
    if (!editing) return;
    const roleChanged = editing.originalRole && editing.role !== editing.originalRole;
    const disabling = editing.originalStatus !== "deactivated" && editing.account_status === "deactivated";
    if (disabling) {
      setConfirmRisk({
        title: `Deactivate ${editing.full_name}?`,
        message: `${editing.full_name} will be signed out and blocked from logging in, while historical attendance records remain intact.`,
        danger: true,
      });
      return;
    }
    if (roleChanged) {
      setConfirmRisk({
        title: "Confirm Role Change",
        message: `Change ${editing.full_name}'s role from ${ROLE_LABELS[editing.originalRole] ?? editing.originalRole} to ${ROLE_LABELS[editing.role] ?? editing.role}?`,
        danger: false,
      });
      return;
    }
    saveEdit();
  }

  async function saveEdit() {
    if (!editing) return;
    setConfirmRisk(null);
    setSaving(true);
    setNotice(null);
    try {
      const { error } = await supabase
        .from("profiles")
        .update({
          role: editing.role,
          account_status: editing.account_status,
          branch_id: editing.branch_id || null,
          department_id: editing.department_id || null,
          team_id: editing.team_id || null,
          designation_id: editing.designation_id || null,
          manager_id: editing.manager_id || null,
          employee_code: editing.employee_code || null,
          deactivated_at: editing.account_status === "deactivated" ? new Date().toISOString() : null,
        })
        .eq("id", editing.id);

      if (error) throw error;

      if (editing.primary_location_id) {
        await supabase.from("employee_locations").upsert(
          {
            org_id: adminProfile.org_id,
            user_id: editing.id,
            location_id: editing.primary_location_id,
            is_primary: true,
            assigned_by: adminProfile.id,
          },
          { onConflict: "user_id,location_id" }
        );
      }

      await supabase.from("audit_logs").insert({
        org_id: adminProfile.org_id,
        actor_id: adminProfile.id,
        target_user_id: editing.id,
        action: "user.update",
        entity_type: "profile",
        entity_id: editing.id,
        new_values: { role: editing.role, account_status: editing.account_status, branch_id: editing.branch_id },
      });

      setPeopleList((prev) =>
        prev.map((item) =>
          item.id === editing.id
            ? {
                ...item,
                role: editing.role,
                account_status: editing.account_status,
                branch_id: editing.branch_id || null,
                department_id: editing.department_id || null,
                team_id: editing.team_id || null,
                designation_id: editing.designation_id || null,
                employee_code: editing.employee_code || null,
              }
            : item
        )
      );
      setEditing(null);
      toast({ message: "Saved worker details.", tone: "success" });
      startTransition(() => router.refresh());
    } catch (e: any) {
      setNotice({ type: "error", text: e.message ?? "Could not save changes" });
    } finally {
      setSaving(false);
    }
  }

  async function handleCsvImport() {
    const lines = csvText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length < 2) {
      setNotice({ type: "error", text: "Please paste the header row plus at least 1 worker row." });
      return;
    }
    const headers = lines[0].split(",").map((h) => h.trim());
    const rows = lines.slice(1).map((line) => {
      const cols = line.split(",").map((c) => c.trim());
      return Object.fromEntries(headers.map((h, i) => [h, cols[i] ?? ""]));
    });

    setSaving(true);
    setNotice(null);
    try {
      const res = await fetch("/api/admin/import-staff", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rows }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Import failed");
      setNotice({ type: "info", text: `Sent invites to ${data.invited} worker(s). Errors: ${data.errors?.length ?? 0}` });
      setCsvOpen(false);
      startTransition(() => router.refresh());
    } catch (e: any) {
      setNotice({ type: "error", text: e.message });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-5 md:space-y-7">
      <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center sm:justify-between gap-3 md:gap-4">
        <div className="space-y-0.5">
          <h2 className="text-[1rem] font-semibold text-[var(--text)]">Staff Directory ({filtered.length})</h2>
          <p className="text-[0.875rem] text-[var(--text-muted)]">View worker profiles, update assignments, or bulk-invite staff</p>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:flex">
          <Button variant="secondary" onClick={() => setCsvOpen(!csvOpen)}>
            <Upload className="h-4 w-4" /> Bulk Invite
          </Button>
          <Button
            variant="primary"
            onClick={() =>
              downloadCsv(
                "staff-list.csv",
                ["Employee ID", "Name", "Email", "Phone", "Role", "Status", "Office", "Department"],
                filtered.map((p: any) => [
                  p.employee_code,
                  p.full_name,
                  p.email,
                  p.phone,
                  ROLE_LABELS[p.role] ?? p.role,
                  STATUS_LABELS[p.account_status] ?? p.account_status,
                  p.branches?.name,
                  p.departments?.name,
                ])
              )
            }
          >
            <Download className="h-4 w-4" /> Export CSV
          </Button>
        </div>
      </div>

      {csvOpen && (
        <SectionCard
          title="Invite Staff from CSV"
          action={
            <button
              type="button"
              onClick={() =>
                downloadCsv(
                  "sample-workers.csv",
                  ["employee_code", "full_name", "email", "phone", "branch_code", "department_code", "joining_date"],
                  [["EMP-2001", "Ramesh Kumar", "ramesh@company.com", "+919876543210", "HQ", "OPS", "2026-12-26"]]
                )
              }
              className="text-[0.75rem] font-medium text-[var(--primary)] hover:underline"
            >
              Download Sample CSV
            </button>
          }
          contentClassName="space-y-3"
        >
          <p className="text-[0.75rem] text-[var(--text-muted)]">
            Required columns: <code className="font-mono">employee_code,full_name,email,phone,branch_code,department_code,joining_date</code>
          </p>
          <Textarea
            rows={5}
            value={csvText}
            onChange={(e) => setCsvText(e.target.value)}
            placeholder="employee_code,full_name,email,phone,branch_code,department_code,joining_date"
            className="font-mono text-[0.75rem]"
          />
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setCsvOpen(false)}>Cancel</Button>
            <Button loading={saving} onClick={handleCsvImport}>Send Invites</Button>
          </div>
        </SectionCard>
      )}

      <SectionCard>
        <div className="grid grid-cols-2 md:grid-cols-12 gap-3">
          <div className="col-span-2 md:col-span-5 relative">
            <Search className="h-4 w-4 text-[var(--text-muted)] absolute left-3 top-[0.625rem]" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by name, email, or employee ID..."
              className="pl-9"
            />
          </div>
          <div className="col-span-1 md:col-span-2">
            <Select value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)}>
              <option value="all">All Roles</option>
              {ROLE_OPTIONS.map((r) => (
                <option key={r.value} value={r.value}>{r.label}</option>
              ))}
            </Select>
          </div>
          <div className="col-span-1 md:col-span-2">
            <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
              <option value="all">All Statuses</option>
              <option value="active">Active</option>
              <option value="pending">Waiting Approval</option>
              <option value="rejected">Rejected</option>
              <option value="deactivated">Deactivated</option>
            </Select>
          </div>
          <div className="col-span-2 md:col-span-3">
            <Select value={branchFilter} onChange={(e) => setBranchFilter(e.target.value)}>
              <option value="all">All Branches</option>
              {branches.map((b: any) => (
                <option key={b.id} value={b.id}>{b.name}</option>
              ))}
            </Select>
          </div>
        </div>
      </SectionCard>

      {filtered.length === 0 ? (
        <EmptyState message="No staff members match your search." />
      ) : (
        <>
          <div className="hidden md:block">
            <TableCard>
              <table className="w-full text-left text-[0.875rem]">
                <thead className="h-[2.75rem] bg-[var(--surface-muted)] border-b border-[var(--border)] text-[0.75rem] font-medium uppercase tracking-[0.04em] text-[var(--text-muted)]">
                  <tr>
                    <th className="px-5 py-3">Staff Member</th>
                    <th className="px-5 py-3">Branch &amp; Department</th>
                    <th className="px-5 py-3">Role</th>
                    <th className="px-5 py-3">Status</th>
                    <th className="px-5 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border)] tabular-nums">
                  {filtered.map((p: any) => (
                    <tr key={p.id} className="hover:bg-[var(--surface-subtle)]/70 transition-colors duration-150">
                      <td className="px-5 py-3.5">
                        <Link href={`/people/${p.id}`} className="flex items-center gap-3 group">
                          <Avatar name={p.full_name} />
                          <div>
                            <div className="font-medium text-[var(--text)] group-hover:text-[var(--primary)] group-hover:underline">
                              {p.full_name}
                            </div>
                            <div className="text-[0.75rem] text-[var(--text-muted)] mt-0.5">
                              <span className="font-mono">{p.employee_code || "No ID"}</span> · {p.email}
                            </div>
                          </div>
                        </Link>
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="text-[var(--text)]">{p.branches?.name || "Not Assigned"}</div>
                        <div className="text-[0.75rem] text-[var(--text-muted)] mt-0.5">
                          {p.departments?.name || "—"} {p.teams?.name ? `· ${p.teams.name}` : ""}
                        </div>
                      </td>
                      <td className="px-5 py-3.5">
                        <Badge variant="neutral">{ROLE_LABELS[p.role] ?? p.role}</Badge>
                      </td>
                      <td className="px-5 py-3.5">
                        <Badge variant={p.account_status === "active" ? "primary" : "warning"}>
                          {STATUS_LABELS[p.account_status] ?? p.account_status}
                        </Badge>
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <Link href={`/people/${p.id}`}>
                            <Button size="sm" variant="secondary">
                              <Eye className="h-3.5 w-3.5" /> View
                            </Button>
                          </Link>
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() =>
                              setEditing({
                                ...p,
                                originalRole: p.role,
                                originalStatus: p.account_status,
                                primary_location_id: (locByUser.get(p.id) ?? [])[0] ?? "",
                              })
                            }
                          >
                            <UserCog className="h-3.5 w-3.5" /> Edit
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </TableCard>
          </div>

          <div className="md:hidden rounded-[0.75rem] border border-[var(--border)] bg-[var(--surface)] divide-y divide-[var(--border)] overflow-hidden">
            {filtered.map((p: any) => (
              <div key={p.id} className="px-3.5 py-3 flex items-center justify-between gap-2.5">
                <Link href={`/people/${p.id}`} className="flex items-center gap-3 min-w-0 flex-1">
                  <Avatar name={p.full_name} className="h-9 w-9" />
                  <div className="min-w-0">
                    <div className="text-[0.875rem] font-semibold text-[var(--text)] truncate">{p.full_name}</div>
                    <div className="text-[0.75rem] text-[var(--text-muted)] truncate mt-0.5">
                      {p.employee_code || "No ID"} · {ROLE_LABELS[p.role] ?? p.role}
                    </div>
                  </div>
                </Link>
                <div className="flex items-center gap-2 shrink-0">
                  <Badge variant={p.account_status === "active" ? "primary" : "warning"}>
                    {p.account_status === "pending" ? "Pending" : STATUS_LABELS[p.account_status] ?? p.account_status}
                  </Badge>
                  <button
                    type="button"
                    aria-label={`Edit ${p.full_name}`}
                    onClick={() =>
                      setEditing({
                        ...p,
                        originalRole: p.role,
                        originalStatus: p.account_status,
                        primary_location_id: (locByUser.get(p.id) ?? [])[0] ?? "",
                      })
                    }
                    className="h-8 w-8 rounded-full border border-[var(--border)] bg-[var(--surface)] inline-flex items-center justify-center text-[var(--secondary)] hover:bg-[var(--surface-muted)] cursor-pointer"
                  >
                    <UserCog className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      <Dialog
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        title={editing ? `Edit Worker: ${editing.full_name}` : ""}
        footer={
          <>
            <Button variant="secondary" onClick={() => setEditing(null)}>Cancel</Button>
            <Button loading={saving} onClick={requestSaveEdit}>Save Changes</Button>
          </>
        }
      >
        {editing && (() => {
          const isLockedAdmin =
            editing.id === adminProfile.id ||
            (["admin", "super_admin"].includes(editing.originalRole) && activeAdminCount <= 1);
          return (
          <div className="space-y-4">
            {isLockedAdmin && (
              <div className="rounded-[0.5rem] border border-[var(--soft-border)] bg-[var(--primary-soft)] px-3 py-2 text-[0.75rem] text-[var(--link)]">
                Protected account: your own admin access and the last active Admin cannot be demoted or deactivated.
              </div>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field label="Employee Code">
                <Input
                  value={editing.employee_code ?? ""}
                  onChange={(e) => setEditing({ ...editing, employee_code: e.target.value })}
                />
              </Field>
              <Field label="Role">
                <Select
                  disabled={isLockedAdmin}
                  value={editing.role}
                  onChange={(e) => setEditing({ ...editing, role: e.target.value })}
                >
                  {ROLE_OPTIONS.map((r) => (
                    <option key={r.value} value={r.value}>{r.label}</option>
                  ))}
                </Select>
              </Field>
              <Field label="Account Status">
                <Select
                  disabled={isLockedAdmin}
                  value={editing.account_status}
                  onChange={(e) => setEditing({ ...editing, account_status: e.target.value })}
                >
                  <option value="active">Active</option>
                  <option value="pending">Waiting Approval</option>
                  <option value="rejected">Rejected</option>
                  <option value="deactivated">Deactivated</option>
                </Select>
              </Field>
            <Field label="Office Branch">
              <Select
                value={editing.branch_id ?? ""}
                onChange={(e) => setEditing({ ...editing, branch_id: e.target.value })}
              >
                <option value="">Not Assigned</option>
                {branches.map((b: any) => <option key={b.id} value={b.id}>{b.name}</option>)}
              </Select>
            </Field>
            <Field label="Department">
              <Select
                value={editing.department_id ?? ""}
                onChange={(e) => setEditing({ ...editing, department_id: e.target.value })}
              >
                <option value="">—</option>
                {departments.map((d: any) => <option key={d.id} value={d.id}>{d.name}</option>)}
              </Select>
            </Field>
            <Field label="Team">
              <Select
                value={editing.team_id ?? ""}
                onChange={(e) => setEditing({ ...editing, team_id: e.target.value })}
              >
                <option value="">—</option>
                {teams.map((t: any) => <option key={t.id} value={t.id}>{t.name}</option>)}
              </Select>
            </Field>
            <Field label="Job Title">
              <Select
                value={editing.designation_id ?? ""}
                onChange={(e) => setEditing({ ...editing, designation_id: e.target.value })}
              >
                <option value="">—</option>
                {designations.map((d: any) => <option key={d.id} value={d.id}>{d.name}</option>)}
              </Select>
            </Field>
              <Field label="Primary Location">
                <Select
                  value={editing.primary_location_id ?? ""}
                  onChange={(e) => setEditing({ ...editing, primary_location_id: e.target.value })}
                >
                  <option value="">—</option>
                  {locations.map((l: any) => <option key={l.id} value={l.id}>{l.name}</option>)}
                </Select>
              </Field>
            </div>
          </div>
          );
        })()}
      </Dialog>

      <ConfirmDialog
        open={Boolean(confirmRisk)}
        onClose={() => setConfirmRisk(null)}
        onConfirm={saveEdit}
        title={confirmRisk?.title ?? "Confirm Change"}
        message={confirmRisk?.message ?? ""}
        danger={Boolean(confirmRisk?.danger)}
        loading={saving}
        confirmLabel={confirmRisk?.danger ? "Deactivate" : "Confirm Change"}
      />
    </div>
  );
}
