import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type AdminRole =
  | "super_admin"
  | "admin"
  | "hr_admin"
  | "branch_admin"
  | "manager"
  | "auditor";

const ALLOWED_CONSOLE_ROLES: string[] = [
  "super_admin",
  "admin",
  "hr_admin",
  "branch_admin",
  "manager",
  "auditor",
];

// Deduplicate auth + profile fetch across ConsoleLayout and nested page.tsx in the same request
export const requireConsoleSession = cache(async () => {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("id, org_id, branch_id, full_name, email, role, account_status, employee_code")
    .eq("id", user.id)
    .single();

  if (!profile || profile.account_status !== "active" || !ALLOWED_CONSOLE_ROLES.includes(profile.role)) {
    redirect("/login?error=access_denied");
  }

  return { supabase, user, profile };
});
