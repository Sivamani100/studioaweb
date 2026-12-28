"use client";

import { cn } from "./cn";

export interface TabOption<T extends string = string> {
  id: T;
  label: string;
  count?: number;
}

export function SegmentedTabs<T extends string = string>({
  tabs,
  value,
  onChange,
  className,
}: {
  tabs: TabOption<T>[];
  value: T;
  onChange: (next: T) => void;
  className?: string;
}) {
  return (
    <div
      role="tablist"
      className={cn(
        "max-w-full overflow-x-auto inline-flex items-center gap-1 rounded-[0.5rem] border border-[var(--border)] bg-[var(--surface-muted)] p-1",
        className
      )}
    >
      {tabs.map((tab) => {
        const active = value === tab.id;
        return (
          <button
            key={tab.id}
            role="tab"
            type="button"
            aria-selected={active}
            onClick={() => onChange(tab.id)}
            className={cn(
              "touch-target h-[1.875rem] px-3 rounded-[0.375rem] text-[0.875rem] font-medium whitespace-nowrap inline-flex items-center gap-1.5 cursor-pointer shrink-0",
              "transition-[background-color,color,border-color] duration-150 ease-out",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]",
              active
                ? "bg-[var(--surface)] text-[var(--text)] border border-[var(--border)]"
                : "text-[var(--secondary)] border border-transparent hover:text-[var(--text)]"
            )}
          >
            <span>{tab.label}</span>
            {typeof tab.count === "number" && (
              <span className="tabular-nums text-[0.75rem] text-[var(--muted)]">({tab.count})</span>
            )}
          </button>
        );
      })}
    </div>
  );
}

export function FilterChip({
  label,
  count,
  active,
  onClick,
  className,
}: {
  label: string;
  count?: number;
  active: boolean;
  onClick: () => void;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "touch-target h-[1.875rem] inline-flex items-center gap-1.5 rounded-[0.5rem] border px-3 text-[0.875rem] font-medium tabular-nums whitespace-nowrap cursor-pointer",
        "transition-[background-color,border-color,color] duration-150 ease-out",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]",
        active
          ? "bg-[var(--primary)] border-[var(--primary)] text-white"
          : "bg-[var(--surface)] border-[var(--border)] text-[var(--secondary)] hover:bg-[var(--surface-muted)] hover:text-[var(--text)]",
        className
      )}
    >
      <span>{label}</span>
      {typeof count === "number" && <span>({count})</span>}
    </button>
  );
}
