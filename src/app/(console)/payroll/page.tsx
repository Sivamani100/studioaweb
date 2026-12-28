import { requireConsoleSession } from "@/lib/auth";
import { todayIstDate } from "@/lib/time";
import { PayrollClient } from "@/components/PayrollClient";

export default async function PayrollPage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string }>;
}) {
  const { supabase, profile } = await requireConsoleSession();
  const params = await searchParams;
  const monthYear = params.month ?? todayIstDate().slice(0, 7);

  const [{ data: summary }, { data: periods }] = await Promise.all([
    supabase.rpc("get_monthly_payroll_summary", { p_org_id: profile.org_id, p_month_year: monthYear }),
    supabase.from("payroll_periods").select("*").eq("org_id", profile.org_id).order("month_year", { ascending: false }),
  ]);

  const currentPeriod = (periods ?? []).find((p: any) => p.month_year === monthYear && !p.branch_id) ?? null;

  return (
    <PayrollClient
      adminProfile={profile}
      monthYear={monthYear}
      summary={summary ?? []}
      currentPeriod={currentPeriod}
      periods={periods ?? []}
    />
  );
}
