"use client";

import { useState } from "react";
import { Calendar, CheckCircle2, Clock, Inbox, Search, Users } from "lucide-react";
import {
  ActionCard,
  Avatar,
  Badge,
  Button,
  ConfirmDialog,
  Dialog,
  EmptyState,
  ErrorState,
  Field,
  FilterChip,
  IconButton,
  Input,
  ListRow,
  ProgressBar,
  SectionCard,
  SegmentedTabs,
  Select,
  StatCard,
  TableCard,
  Textarea,
  Toggle,
  TrendChart,
  useToast,
} from "@/components/ui";
import { formatDisplayDate, formatInr } from "@/lib/time";

const SAMPLE_TREND = [
  { work_date: "2026-12-20", present_count: 8, half_day_count: 1, late_count: 2, leave_or_absent_count: 2 },
  { work_date: "2026-12-21", present_count: 10, half_day_count: 0, late_count: 1, leave_or_absent_count: 2 },
  { work_date: "2026-12-22", present_count: 9, half_day_count: 1, late_count: 2, leave_or_absent_count: 1 },
  { work_date: "2026-12-23", present_count: 11, half_day_count: 0, late_count: 1, leave_or_absent_count: 1 },
  { work_date: "2026-12-24", present_count: 10, half_day_count: 1, late_count: 1, leave_or_absent_count: 1 },
  { work_date: "2026-12-25", present_count: 12, half_day_count: 0, late_count: 0, leave_or_absent_count: 1 },
  { work_date: "2026-12-26", present_count: 10, half_day_count: 1, late_count: 2, leave_or_absent_count: 0 },
];

export function UiPreviewClient() {
  const { toast } = useToast();
  const [tab, setTab] = useState("overview");
  const [chip, setChip] = useState("all");
  const [toggleOn, setToggleOn] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [loadingBtn, setLoadingBtn] = useState(false);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[1.125rem] font-semibold text-[var(--text)]">Design System Preview</h1>
          <p className="text-[0.8125rem] text-[var(--text-muted)]">
            Blue Light &amp; Dark Tokens · {formatDisplayDate("2026-12-26")} · {formatInr(163764)}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="secondary"
            onClick={() =>
              toast({
                message: "Marked Anjali Sharma as Present.",
                tone: "success",
                onUndo: () => toast({ message: "Reverted mark to Unmarked.", tone: "info" }),
              })
            }
          >
            Test Undo Toast
          </Button>
          <Button variant="secondary" onClick={() => setConfirmOpen(true)}>
            Confirm Dialog
          </Button>
          <Button onClick={() => setDialogOpen(true)}>Open Dialog</Button>
        </div>
      </div>

      {/* Tokens */}
      <SectionCard title="Color Tokens (Reference Semantic Palette)">
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3 text-[0.75rem]">
          {[
            { name: "Primary Teal", hex: "#326662" },
            { name: "Working Blue", hex: "#1474BC" },
            { name: "Break Mint", hex: "#54BCB4" },
            { name: "Overtime", hex: "#FC8000" },
            { name: "Day Off", hex: "#F4C400" },
            { name: "Late / Alert", hex: "#E44808" },
            { name: "Approved", hex: "#3E8E41" },
            { name: "Dark Ink", hex: "#1C202C" },
          ].map((c) => (
            <div key={c.name} className="rounded-[0.5rem] border border-[var(--border)] bg-[var(--surface)] p-2">
              <div className="h-8 rounded-[0.375rem] border border-[var(--border)] mb-2" style={{ backgroundColor: c.hex }} />
              <div className="font-medium text-[var(--text)]">{c.name}</div>
              <div className="font-mono text-[0.75rem] text-[var(--text-muted)]">{c.hex}</div>
            </div>
          ))}
        </div>
      </SectionCard>

      {/* Buttons (only 2 heights: 1.75rem compact and 2.25rem standard) */}
      <SectionCard title="Buttons (1.75rem Compact & 2.25rem Standard)">
        <div className="flex flex-wrap items-center gap-3">
          <Button size="sm" variant="primary">1.75rem Compact</Button>
          <Button size="md" variant="primary">2.25rem Primary</Button>
          <Button size="md" variant="secondary">Secondary</Button>
          <Button size="md" variant="ghost">Ghost</Button>
          <Button size="md" variant="danger">Danger</Button>
          <Button size="md" disabled>Disabled</Button>
          <Button
            size="md"
            loading={loadingBtn}
            onClick={() => {
              setLoadingBtn(true);
              setTimeout(() => setLoadingBtn(false), 900);
            }}
          >
            Click to Load
          </Button>
          <IconButton aria-label="Search">
            <Search className="h-4 w-4" />
          </IconButton>
        </div>
      </SectionCard>

      {/* Responsive 4 -> 2x2 -> 1 Card Grid */}
      <div className="space-y-3">
        <div className="grid-4-2-1">
          <ActionCard href="/approvals" icon={Inbox} title="Approvals Queue" description="4 requests waiting review" />
          <ActionCard href="/attendance" icon={Clock} title="Daily Attendance" description="10 marked today" />
          <ActionCard href="/people" icon={Users} title="Staff Directory" description="16 active members" />
          <ActionCard href="/leave" icon={Calendar} title="Leave Balances" description="4 leave types configured" />
        </div>
        <div className="grid-4-2-1">
          <StatCard label="Total Active Staff" value={16} detail="Across 4 office branches" icon={Users} />
          <StatCard label="Present Today" value={10} detail="+2 vs yesterday (8)" icon={CheckCircle2} />
          <StatCard label="Late Arrivals" value={2} detail="2 came past grace time" accentDetail />
          <StatCard label="Monthly Payroll" value={formatInr(163764)} detail="Indian number format" />
        </div>
      </div>

      {/* Tabs, Chips, Inputs, Badges, Toggle, Progress */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <SectionCard title="Segmented Tabs, Filter Chips & Form Controls" contentClassName="space-y-4">
          <SegmentedTabs
            value={tab}
            onChange={setTab}
            tabs={[
              { id: "overview", label: "Overview" },
              { id: "queue", label: "Pending", count: 6 },
              { id: "logs", label: "Audit Logs" },
            ]}
          />
          <div className="flex flex-wrap gap-2">
            <FilterChip label="All" count={13} active={chip === "all"} onClick={() => setChip("all")} />
            <FilterChip label="Present" count={10} active={chip === "present"} onClick={() => setChip("present")} />
            <FilterChip label="Late" count={2} active={chip === "late"} onClick={() => setChip("late")} />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label="Worker Name">
              <Input placeholder="Enter full name..." />
            </Field>
            <Field label="Branch" error="Select an active branch">
              <Select defaultValue="">
                <option value="">Choose office...</option>
                <option value="hq">Hyderabad HQ</option>
              </Select>
            </Field>
          </div>
          <Field label="Notes">
            <Textarea placeholder="Add optional notes..." />
          </Field>
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Badge variant="primary" showIcon>Active</Badge>
            <Badge variant="neutral">Standard</Badge>
            <Badge variant="warning" showIcon>Pending</Badge>
            <Badge variant="danger" showIcon>Absent</Badge>
            <Badge variant="muted">Archived</Badge>
            <Avatar name="Siva Mallipurapu" />
            <Toggle checked={toggleOn} onChange={() => setToggleOn(!toggleOn)} label="Sample switch" />
          </div>
          <div className="space-y-2.5">
            <div className="space-y-1">
              <div className="flex justify-between text-[0.75rem] text-[var(--secondary)]">
                <span>Operations (Above 80% Blue)</span>
                <span className="font-medium tabular-nums">88%</span>
              </div>
              <ProgressBar value={88} />
            </div>
            <div className="space-y-1">
              <div className="flex justify-between text-[0.75rem] text-[var(--accent-text)]">
                <span>Field Support (Below 80% Amber)</span>
                <span className="font-medium tabular-nums">72%</span>
              </div>
              <ProgressBar value={72} tone="auto" />
            </div>
          </div>
        </SectionCard>

        <SectionCard title="Attendance Trend & List Rows" contentClassName="space-y-4">
          <TrendChart data={SAMPLE_TREND} />
          <div className="pt-2">
            <ListRow label="Mobile App Check-In" value={10} dotColor="#1474BC" />
            <ListRow label="Gate Kiosk" value={2} dotColor="#54BCB4" />
            <ListRow label="Marked by Admin" value={1} dotColor="#FC8000" />
          </div>
        </SectionCard>
      </div>

      {/* Table + States */}
      <TableCard title="Standard Table (Avatar Rows, Tabular Numbers)">
        <table className="w-full text-left text-[0.875rem]">
          <thead className="h-[2.5rem] bg-[var(--surface-muted)] border-b border-[var(--border)] text-[0.75rem] font-medium uppercase tracking-[0.04em] text-[var(--text-muted)]">
            <tr>
              <th className="px-4">Employee</th>
              <th className="px-4">Status</th>
              <th className="px-4 text-right">Worked</th>
              <th className="px-4 text-right">Payable</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border)] tabular-nums">
            <tr className="h-[3.5rem] hover:bg-[var(--surface-subtle)]/70">
              <td className="px-4">
                <div className="flex items-center gap-3">
                  <Avatar name="Siva Mallipurapu" />
                  <div>
                    <div className="font-medium text-[var(--text)]">Siva Mallipurapu</div>
                    <div className="font-mono text-[0.75rem] text-[var(--text-muted)]">EMP-0001</div>
                  </div>
                </div>
              </td>
              <td className="px-4"><Badge variant="primary" showIcon>Present</Badge></td>
              <td className="px-4 text-right text-[var(--secondary)]">8h 30m</td>
              <td className="px-4 text-right font-medium text-[var(--text)]">{formatInr(42500)}</td>
            </tr>
            <tr className="h-[2.75rem] bg-[var(--surface-muted)] font-semibold">
              <td className="px-4" colSpan={2}>Total</td>
              <td className="px-4 text-right">8h 30m</td>
              <td className="px-4 text-right">{formatInr(42500)}</td>
            </tr>
          </tbody>
        </table>
      </TableCard>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <EmptyState
          message="No pending requests."
          action={<Button size="sm" variant="secondary">Refresh Queue</Button>}
        />
        <ErrorState message="Could not sync shift assignment." onRetry={() => {}} />
      </div>

      <Dialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        title="Sample Dialog"
        footer={
          <>
            <Button variant="secondary" onClick={() => setDialogOpen(false)}>Cancel</Button>
            <Button onClick={() => setDialogOpen(false)}>Save Changes</Button>
          </>
        }
      >
        <Field label="Reason">
          <Input placeholder="Enter short note..." />
        </Field>
      </Dialog>

      <ConfirmDialog
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={() => {
          setConfirmOpen(false);
          toast({ message: "Action confirmed.", tone: "success" });
        }}
        title="Confirm Action"
        message="Are you sure you want to apply this change to selected records?"
        confirmLabel="Confirm"
      />
    </div>
  );
}
