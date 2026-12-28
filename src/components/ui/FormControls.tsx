"use client";

import * as React from "react";
import { cn } from "./cn";

export function Field({
  label,
  error,
  children,
  className,
}: {
  label?: string;
  error?: string | null;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("w-full", className)}>
      {label && (
        <label className="block text-[0.875rem] font-medium text-[var(--text)] mb-1.5">
          {label}
        </label>
      )}
      {children}
      {error && <p className="mt-1 text-[0.75rem] text-[var(--danger-text)]">{error}</p>}
    </div>
  );
}

const CONTROL_BASE =
  "rounded-[0.5rem] border border-[var(--border)] bg-[var(--surface)] px-3 text-[0.875rem] text-[var(--text)] placeholder:text-[var(--muted)] transition-[border-color,box-shadow,background-color] duration-150 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] focus-visible:border-[var(--primary)] disabled:bg-[var(--surface-muted)] disabled:text-[var(--muted)] disabled:cursor-not-allowed";

function hasExplicitWidth(className?: string): boolean {
  if (!className) return false;
  return className.split(/\s+/).some((tok) => /^(?:[a-z0-9-]+:)?w-/.test(tok));
}

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  function Input({ className, ...props }, ref) {
    return (
      <input
        ref={ref}
        className={cn(CONTROL_BASE, !hasExplicitWidth(className) && "w-full", "touch-target h-[2.25rem]", className)}
        {...props}
      />
    );
  }
);

export const Select = React.forwardRef<HTMLSelectElement, React.SelectHTMLAttributes<HTMLSelectElement>>(
  function Select({ className, children, ...props }, ref) {
    return (
      <select
        ref={ref}
        className={cn(CONTROL_BASE, !hasExplicitWidth(className) && "w-full", "touch-target h-[2.25rem]", className)}
        {...props}
      >
        {children}
      </select>
    );
  }
);

export const Textarea = React.forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement>>(
  function Textarea({ className, ...props }, ref) {
    return (
      <textarea
        ref={ref}
        className={cn(CONTROL_BASE, !hasExplicitWidth(className) && "w-full", "py-2 min-h-[5.5rem]", className)}
        {...props}
      />
    );
  }
);
