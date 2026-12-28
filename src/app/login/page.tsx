"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Button, ErrorState, Field, Input } from "@/components/ui";

function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const accessDenied = params.get("error") === "access_denied";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(
    accessDenied ? "Only active Admins, HR, or Managers can access the web console." : null
  );

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    const supabase = createClient();
    const { error: signInErr } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    if (signInErr) {
      setError("Incorrect email or password. Please check and try again.");
      setLoading(false);
      return;
    }
    router.push("/dashboard");
    router.refresh();
  }

  return (
    <div className="w-full max-w-[420px] rounded-[0.75rem] bg-[var(--surface)] p-6 border border-[var(--border)] space-y-5">
      <div className="flex items-center gap-3">
        <img src="/studio-a-logo.svg" alt="Studio A Architectures" className="h-10 w-10 object-contain shrink-0" />
        <div>
          <h1 className="text-[1.125rem] font-semibold text-[var(--text)] leading-tight">Studio A Architectures</h1>
          <p className="text-[0.75rem] text-[var(--text-muted)]">Admin &amp; Manager Sign In</p>
        </div>
      </div>

      <p className="text-[0.875rem] text-[var(--text-secondary)]">
        Sign in with your administrator email and password to manage attendance, leave, shifts, and payroll exports.
      </p>

      {error && <ErrorState message={error} />}

      <form onSubmit={handleSubmit} className="space-y-4">
        <Field label="Work Email">
          <Input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="name@company.com"
          />
        </Field>

        <Field label="Password">
          <Input
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Enter password"
          />
        </Field>

        <Button type="submit" size="md" loading={loading} className="w-full">
          Sign In
        </Button>
      </form>
    </div>
  );
}

export default function LoginPage() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-[var(--background)] px-4">
      <Suspense fallback={<div className="text-[0.875rem] text-[var(--text-muted)]">Loading...</div>}>
        <LoginForm />
      </Suspense>
    </div>
  );
}
