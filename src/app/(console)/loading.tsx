export default function ConsoleLoading() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="grid-4-2-1">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-[4.5rem] rounded-[0.75rem] border border-[var(--border)] bg-[var(--surface)] p-4" />
        ))}
      </div>

      <div className="grid-4-2-1">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-[6.75rem] rounded-[0.75rem] border border-[var(--border)] bg-[var(--surface)] p-4 space-y-3">
            <div className="h-3 w-24 rounded bg-[var(--surface-muted)]" />
            <div className="h-6 w-16 rounded bg-[var(--primary-soft)]" />
            <div className="h-3 w-32 rounded bg-[var(--surface-muted)]" />
          </div>
        ))}
      </div>

      <div className="rounded-[0.75rem] border border-[var(--border)] bg-[var(--surface)] p-5 space-y-3">
        <div className="h-4 w-40 rounded bg-[var(--primary-soft)]" />
        {[0, 1, 2, 3, 4].map((r) => (
          <div key={r} className="h-[2.75rem] w-full rounded-[0.5rem] bg-[var(--surface-muted)]" />
        ))}
      </div>
    </div>
  );
}
