import { NextResponse } from "next/server";
import { createClient as createServerClient } from "@/lib/supabase/server";
import { createClient as createAdminClient } from "@supabase/supabase-js";

export async function POST(request: Request) {
  try {
    const supabase = await createServerClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { data: actor } = await supabase
      .from("profiles")
      .select("id, org_id, role, account_status")
      .eq("id", user.id)
      .single();

    if (!actor || actor.account_status !== "active" || !["super_admin", "admin", "hr_admin"].includes(actor.role)) {
      return NextResponse.json({ error: "Only HR Admins and Admins can bulk-invite staff" }, { status: 403 });
    }

    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!serviceKey) {
      return NextResponse.json(
        {
          error:
            "SUPABASE_SERVICE_ROLE_KEY is not set in admin-web environment. Add it server-side or run scripts/import-staff-csv.mjs.",
        },
        { status: 501 }
      );
    }

    const { rows } = await request.json();
    if (!Array.isArray(rows) || rows.length === 0) {
      return NextResponse.json({ error: "No CSV rows provided" }, { status: 400 });
    }

    const admin = createAdminClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, serviceKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const [{ data: branches }, { data: departments }] = await Promise.all([
      admin.from("branches").select("id, code").eq("org_id", actor.org_id),
      admin.from("departments").select("id, code").eq("org_id", actor.org_id),
    ]);

    const branchMap = new Map((branches ?? []).map((b) => [b.code.toUpperCase(), b.id]));
    const deptMap = new Map((departments ?? []).map((d) => [(d.code ?? "").toUpperCase(), d.id]));

    let invited = 0;
    const errors: string[] = [];

    for (const row of rows) {
      try {
        const { data: inv, error: invErr } = await admin.auth.admin.inviteUserByEmail(row.email, {
          data: { full_name: row.full_name, employee_code: row.employee_code },
        });
        if (invErr || !inv.user) throw new Error(invErr?.message ?? "Invite failed");

        const { error: profErr } = await admin.from("profiles").upsert({
          id: inv.user.id,
          org_id: actor.org_id,
          branch_id: branchMap.get((row.branch_code ?? "").toUpperCase()) ?? null,
          department_id: deptMap.get((row.department_code ?? "").toUpperCase()) ?? null,
          employee_code: row.employee_code || null,
          full_name: row.full_name,
          email: row.email,
          phone: row.phone || null,
          joining_date: row.joining_date || null,
          role: "employee",
          account_status: "pending",
        });
        if (profErr) throw profErr;
        invited++;
      } catch (err: any) {
        errors.push(`${row.email}: ${err.message}`);
      }
    }

    await admin.from("audit_logs").insert({
      org_id: actor.org_id,
      actor_id: actor.id,
      action: "users.bulk_csv_invite",
      entity_type: "profile",
      new_values: { invited, failed: errors.length },
    });

    return NextResponse.json({ invited, errors });
  } catch (err: any) {
    return NextResponse.json({ error: err.message ?? "Server error" }, { status: 500 });
  }
}
