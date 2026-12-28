export function formatIstTime(iso: string | null | undefined): string {
  if (!iso) return "—";
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).format(new Date(iso));
}

export function formatDisplayDate(input: string | Date | null | undefined): string {
  if (!input) return "—";
  const d =
    typeof input === "string" && /^\d{4}-\d{2}-\d{2}$/.test(input)
      ? new Date(`${input}T00:00:00+05:30`)
      : new Date(input);
  if (Number.isNaN(d.getTime())) return String(input);
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(d);
}

export function formatShortDate(input: string | Date | null | undefined): string {
  if (!input) return "—";
  const d =
    typeof input === "string" && /^\d{4}-\d{2}-\d{2}$/.test(input)
      ? new Date(`${input}T00:00:00+05:30`)
      : new Date(input);
  if (Number.isNaN(d.getTime())) return String(input);
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "short",
  }).format(d);
}

export function formatIstDateTime(iso: string | null | undefined): string {
  if (!iso) return "—";
  return `${formatDisplayDate(iso)}, ${formatIstTime(iso)}`;
}

export function formatIndianNumber(val: number | string | null | undefined): string {
  const num = Number(val ?? 0);
  if (!Number.isFinite(num)) return "0";
  const hasFraction = Math.abs(num % 1) > 0.0001;
  return new Intl.NumberFormat("en-IN", {
    minimumFractionDigits: hasFraction ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(num);
}

export function formatInr(val: number | string | null | undefined): string {
  const num = Number(val ?? 0);
  if (!Number.isFinite(num)) return "₹0";
  const abs = Math.abs(num);
  const hasPaise = Math.round(abs * 100) % 100 !== 0;
  const formatted = new Intl.NumberFormat("en-IN", {
    minimumFractionDigits: hasPaise ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(abs);
  return num < 0 ? `-₹${formatted}` : `₹${formatted}`;
}

export function todayIstDate(): string {
  const now = new Date();
  const ist = new Date(now.getTime() + 330 * 60 * 1000);
  return ist.toISOString().slice(0, 10);
}

export function formatMinutes(mins: number | null | undefined): string {
  if (!mins || mins <= 0) return "0h 0m";
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `${h}h ${m}m`;
}

export function formatShiftTiming(shift: {
  shift_type?: string | null;
  start_time?: string | null;
  end_time?: string | null;
  split_start_2?: string | null;
  split_end_2?: string | null;
}): string {
  const first = `${shift.start_time ?? "—"}–${shift.end_time ?? "—"}`;
  if (shift.shift_type === "split" && shift.split_start_2 && shift.split_end_2) {
    return `${first} & ${shift.split_start_2}–${shift.split_end_2}`;
  }
  return first;
}

export function downloadCsv(
  filename: string,
  headers: string[],
  rows: (string | number | boolean | null | undefined)[][]
) {
  const escape = (val: unknown) => {
    const s = String(val ?? "");
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const csv = [headers.map(escape).join(","), ...rows.map((r) => r.map(escape).join(","))].join("\n");
  const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
