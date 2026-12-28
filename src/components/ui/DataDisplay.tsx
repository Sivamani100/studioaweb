import * as React from "react";
import { AlertCircle, AlertTriangle, CheckCircle2, Clock, Inbox, X } from "lucide-react";
import { cn } from "./cn";
import { Button } from "./Button";

export type BadgeVariant = "primary" | "success" | "neutral" | "warning" | "danger" | "muted";

const BADGE_VARIANTS: Record<BadgeVariant, string> = {
  primary: "bg-[var(--working-soft)] text-[var(--working)] border border-[var(--working-border)]",
  success: "bg-[var(--success-soft)] text-[var(--success-text)] border border-[var(--success-border)]",
  neutral: "bg-[var(--surface-muted)] text-[var(--secondary)] border border-[var(--border)]",
  warning: "bg-[var(--accent-soft)] text-[var(--accent-text)] border border-[var(--accent-border)]",
  danger: "bg-[var(--danger-soft)] text-[var(--danger-text)] border border-[var(--danger-border)]",
  muted: "bg-[var(--surface-muted)] text-[var(--muted)] border border-[var(--border)]",
};

export function Badge({
  children,
  variant = "primary",
  showIcon = false,
  className,
}: {
  children: React.ReactNode;
  variant?: BadgeVariant;
  showIcon?: boolean;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 h-[1.375rem] rounded-[0.375rem] px-2 text-[0.75rem] font-medium whitespace-nowrap tabular-nums",
        BADGE_VARIANTS[variant],
        className
      )}
    >
      {showIcon && (variant === "primary" || variant === "success") && <CheckCircle2 className="h-3 w-3 shrink-0" />}
      {showIcon && variant === "warning" && <Clock className="h-3 w-3 shrink-0" />}
      {showIcon && variant === "danger" && <AlertTriangle className="h-3 w-3 shrink-0" />}
      {children}
    </span>
  );
}

export function Avatar({
  name,
  src,
  className,
}: {
  name: string;
  src?: string | null;
  className?: string;
}) {
  const initials = name
    .split(" ")
    .map((s) => s[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  if (src) {
    return (
      <img
        src={src}
        alt={name}
        className={cn("h-9 w-9 rounded-full object-cover border border-[var(--soft-border)] shrink-0", className)}
      />
    );
  }

  return (
    <div
      className={cn(
        "h-9 w-9 rounded-full bg-[var(--primary-soft)] text-[var(--link)] border border-[var(--soft-border)] text-[0.75rem] font-semibold flex items-center justify-center shrink-0",
        className
      )}
    >
      {initials || "W"}
    </div>
  );
}

export function Toggle({
  checked,
  onChange,
  disabled = false,
  label,
}: {
  checked: boolean;
  onChange: () => void;
  disabled?: boolean;
  label?: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={onChange}
      className={cn(
        "inline-flex h-[1.125rem] w-[2.125rem] shrink-0 items-center rounded-full p-[2px] cursor-pointer",
        "transition-colors duration-150 ease-out",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] focus-visible:ring-offset-1",
        "disabled:opacity-50 disabled:cursor-not-allowed",
        checked ? "bg-[var(--primary)] justify-end" : "bg-[var(--border-strong)] justify-start"
      )}
    >
      <span className="h-[0.875rem] w-[0.875rem] rounded-full bg-white transition-transform duration-150 ease-out" />
    </button>
  );
}

export function ProgressBar({
  value,
  tone = "auto",
  className,
}: {
  value: number;
  tone?: "auto" | "primary" | "accent";
  className?: string;
}) {
  const pct = Math.max(0, Math.min(100, value));
  const useAmber = tone === "accent" || (tone === "auto" && pct < 80);
  return (
    <div className={cn("h-2 w-full rounded-full bg-[var(--surface-muted)] overflow-hidden", className)}>
      <div
        className="h-full rounded-full transition-[width,background-color] duration-150 ease-out"
        style={{
          width: `${pct}%`,
          backgroundColor: useAmber ? "var(--accent)" : "var(--primary)",
        }}
      />
    </div>
  );
}

export function ListRow({
  label,
  value,
  dotColor,
  className,
}: {
  label: React.ReactNode;
  value: React.ReactNode;
  dotColor?: string;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex items-center justify-between gap-3 py-2.5 border-b border-[var(--border)] last:border-b-0 text-[0.875rem]",
        className
      )}
    >
      <div className="flex items-center gap-2 text-[var(--secondary)] min-w-0">
        {dotColor && <span className="h-2 w-2 rounded-full shrink-0" style={{ backgroundColor: dotColor }} />}
        <span className="truncate">{label}</span>
      </div>
      <span className="font-medium text-[var(--text)] tabular-nums shrink-0">{value}</span>
    </div>
  );
}

export function TableCard({
  title,
  action,
  children,
  className,
}: {
  title?: React.ReactNode;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("rounded-[0.75rem] border border-[var(--border)] bg-[var(--surface)] overflow-hidden", className)}>
      {(title || action) && (
        <div className="px-5 sm:px-6 py-4 border-b border-[var(--border)] flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-[0.9375rem] font-semibold text-[var(--text)]">{title}</h2>
          {action}
        </div>
      )}
      <div className="overflow-x-auto">{children}</div>
    </div>
  );
}

export function Dialog({
  open,
  onClose,
  title,
  children,
  footer,
  maxWidth = "max-w-lg",
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  maxWidth?: string;
}) {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        className={cn(
          "w-full rounded-[0.75rem] border border-[var(--border)] bg-[var(--surface)] shadow-xl max-h-[90dvh] flex flex-col overflow-hidden",
          maxWidth
        )}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-[var(--border)] shrink-0">
          <h3 className="text-[1rem] font-semibold text-[var(--text)]">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="h-8 w-8 rounded-[0.5rem] inline-flex items-center justify-center text-[var(--muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--text)] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="p-5 overflow-y-auto flex-1">{children}</div>
        {footer && (
          <div className="flex items-center justify-end gap-2 px-5 py-3.5 border-t border-[var(--border)] bg-[var(--surface)] shrink-0">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}

export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  message,
  confirmLabel = "Confirm",
  danger = false,
  loading = false,
}: {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  message: string;
  confirmLabel?: string;
  danger?: boolean;
  loading?: boolean;
}) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={title}
      maxWidth="max-w-md"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button variant={danger ? "danger" : "primary"} loading={loading} onClick={onConfirm}>
            {confirmLabel}
          </Button>
        </>
      }
    >
      <p className="text-[0.875rem] text-[var(--secondary)] leading-relaxed">{message}</p>
    </Dialog>
  );
}

export function EmptyState({
  icon: Icon = Inbox,
  message,
  action,
}: {
  icon?: React.ComponentType<{ className?: string }>;
  message: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="rounded-[0.75rem] border border-[var(--border)] bg-[var(--surface)] p-8 text-center flex flex-col items-center gap-3">
      <div className="h-10 w-10 rounded-[0.5rem] bg-[var(--primary-soft)] text-[var(--link)] border border-[var(--soft-border)] flex items-center justify-center">
        <Icon className="h-4 w-4" />
      </div>
      <p className="text-[0.875rem] text-[var(--secondary)]">{message}</p>
      {action}
    </div>
  );
}

export function ErrorState({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div className="rounded-[0.75rem] border border-[var(--danger-border)] bg-[var(--danger-soft)] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-2 text-[0.875rem] text-[var(--danger-text)] font-medium">
        <AlertCircle className="h-4 w-4 shrink-0" />
        <span>{message}</span>
      </div>
      {onRetry && (
        <Button size="sm" variant="danger" onClick={onRetry}>
          Retry
        </Button>
      )}
    </div>
  );
}
