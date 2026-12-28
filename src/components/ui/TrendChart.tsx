"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatIndianNumber, formatShortDate, todayIstDate } from "@/lib/time";

export interface TrendDatum {
  work_date: string;
  present_count?: number;
  half_day_count?: number;
  late_count?: number;
  leave_or_absent_count?: number;
}

const SERIES = [
  { key: "present_count", label: "Present", color: "var(--chart-present, #1474BC)" },
  { key: "half_day_count", label: "Half Day", color: "var(--chart-half, #54BCB4)" },
  { key: "late_count", label: "Late", color: "var(--chart-late, #E44808)" },
  { key: "leave_or_absent_count", label: "Leave / Absent", color: "var(--chart-absent, #F4C400)" },
] as const;

export function TrendChart({ data }: { data: TrendDatum[] }) {
  const today = todayIstDate();

  const chartData = data.map((d) => {
    const dt = new Date(`${d.work_date}T00:00:00+05:30`);
    const isSunday = dt.getUTCDay() === 0;
    const isToday = d.work_date === today;
    const short = formatShortDate(d.work_date);
    return {
      work_date: d.work_date,
      label: isToday ? `${short} (so far)` : isSunday ? `${short} (Sun)` : short,
      tickLabel: short,
      present_count: d.present_count ?? 0,
      half_day_count: d.half_day_count ?? 0,
      late_count: d.late_count ?? 0,
      leave_or_absent_count: d.leave_or_absent_count ?? 0,
    };
  });

  return (
    <div className="space-y-3 w-full">
      <div className="flex flex-wrap items-center justify-start sm:justify-end gap-x-3.5 gap-y-1.5">
        {SERIES.map((s) => (
          <div key={s.key} className="inline-flex items-center gap-1.5 text-[0.75rem] text-[var(--muted)]">
            <span className="h-2.5 w-2.5 rounded-[2px] shrink-0" style={{ backgroundColor: s.color }} />
            <span>{s.label}</span>
          </div>
        ))}
      </div>

      <div className="w-full h-[15rem] sm:h-[21rem]">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={chartData} margin={{ top: 8, right: 4, left: -22, bottom: 0 }} maxBarSize={26}>
            <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 3" />
            <XAxis
              dataKey="tickLabel"
              axisLine={false}
              tickLine={false}
              interval="preserveStartEnd"
              minTickGap={28}
              tick={{ fill: "var(--muted)", fontSize: 11 }}
              dy={6}
            />
            <YAxis
              axisLine={false}
              tickLine={false}
              allowDecimals={false}
              tickFormatter={(v) => formatIndianNumber(v)}
              tick={{ fill: "var(--muted)", fontSize: 11 }}
            />
            <Tooltip
              cursor={{ fill: "var(--surface-muted)" }}
              labelFormatter={(_lbl, payload) => payload?.[0]?.payload?.label ?? _lbl}
              contentStyle={{
                backgroundColor: "#1C202C",
                borderColor: "#1C202C",
                borderRadius: "0.5rem",
                fontSize: "0.75rem",
                color: "#FFFFFF",
              }}
              itemStyle={{ color: "#E5E7EB" }}
              labelStyle={{ color: "#FFFFFF", fontWeight: 600 }}
            />
            <Bar dataKey="present_count" name="Present" stackId="att" fill="var(--chart-present, #1474BC)" isAnimationActive={false} />
            <Bar dataKey="half_day_count" name="Half Day" stackId="att" fill="var(--chart-half, #54BCB4)" isAnimationActive={false} />
            <Bar dataKey="late_count" name="Late" stackId="att" fill="var(--chart-late, #E44808)" isAnimationActive={false} />
            <Bar
              dataKey="leave_or_absent_count"
              name="Leave / Absent"
              stackId="att"
              fill="var(--chart-absent, #F4C400)"
              radius={[4, 4, 0, 0]}
              isAnimationActive={false}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
