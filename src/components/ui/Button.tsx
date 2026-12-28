"use client";

import * as React from "react";
import { Loader2 } from "lucide-react";
import { cn } from "./cn";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";
export type ButtonSize = "sm" | "md";

const VARIANT_CLS: Record<ButtonVariant, string> = {
  primary:
    "bg-[var(--primary)] text-white border border-[var(--primary)] hover:bg-[var(--primary-hover)] hover:border-[var(--primary-hover)] active:bg-[var(--primary-pressed)]",
  secondary:
    "bg-[var(--surface)] text-[var(--text)] border border-[var(--border)] hover:bg-[var(--surface-muted)] hover:border-[var(--border-strong)] active:bg-[var(--primary-soft)]",
  ghost:
    "bg-transparent text-[var(--secondary)] border border-transparent hover:bg-[var(--surface-muted)] hover:text-[var(--text)]",
  danger:
    "bg-[var(--surface)] text-[var(--danger-text)] border border-[var(--danger-border)] hover:bg-[var(--danger-soft)]",
};

// Strictly two control heights: standard 2.25rem (md) and compact 1.75rem (sm)
const SIZE_CLS: Record<ButtonSize, string> = {
  sm: "h-[1.75rem] px-3 text-[0.8125rem]",
  md: "h-[2.25rem] px-4 text-[0.875rem]",
};

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = "primary", size = "md", loading = false, disabled, className, children, type = "button", ...props },
  ref
) {
  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled || loading}
      className={cn(
        "touch-target relative inline-flex items-center justify-center gap-2 rounded-[0.5rem] font-medium whitespace-nowrap select-none cursor-pointer",
        "transition-[background-color,border-color,color,opacity] duration-150 ease-out",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] focus-visible:ring-offset-1",
        "disabled:opacity-50 disabled:pointer-events-none",
        VARIANT_CLS[variant],
        SIZE_CLS[size],
        className
      )}
      {...props}
    >
      <span className={cn("inline-flex items-center justify-center gap-2", loading && "invisible")}>
        {children}
      </span>
      {loading && (
        <span className="absolute inset-0 flex items-center justify-center">
          <Loader2 className="h-4 w-4 animate-spin" />
        </span>
      )}
    </button>
  );
});

export interface IconButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: "sm" | "md";
}

export const IconButton = React.forwardRef<HTMLButtonElement, IconButtonProps>(function IconButton(
  { variant = "secondary", size = "md", className, type = "button", ...props },
  ref
) {
  return (
    <button
      ref={ref}
      type={type}
      className={cn(
        "touch-target inline-flex items-center justify-center rounded-[0.5rem] shrink-0 cursor-pointer",
        "transition-[background-color,border-color,color,opacity] duration-150 ease-out",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] focus-visible:ring-offset-1",
        "disabled:opacity-50 disabled:pointer-events-none",
        VARIANT_CLS[variant],
        size === "sm" ? "h-[1.75rem] w-[1.75rem]" : "h-[2.25rem] w-[2.25rem]",
        className
      )}
      {...props}
    />
  );
});
