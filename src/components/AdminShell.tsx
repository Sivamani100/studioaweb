"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { AttendanceModes, DEFAULT_ATTENDANCE_MODES } from "@/lib/attendance-modes";
import {
  BarChart3,
  Bell,
  Briefcase,
  CalendarCheck,
  CalendarRange,
  ChevronDown,
  Clock,
  Inbox,
  LayoutGrid,
  LifeBuoy,
  LogOut,
  Megaphone,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  QrCode,
  ReceiptIndianRupee,
  Search,
  ShieldCheck,
  Tablet,
  Timer,
  User,
  Users,
  X,
} from "lucide-react";
import { IconButton } from "@/components/ui";
import { formatIstDateTime } from "@/lib/time";

type Counts = {
  approvals: number;
  staff: number;
  remote: number;
  overtime: number;
  helpdesk: number;
  policies: number;
};

const ROLE_LABELS: Record<string, string> = {
  super_admin: "Owner / Main Admin",
  admin: "Admin",
  hr_admin: "HR Manager",
  branch_admin: "Branch Manager",
  manager: "Team Manager",
  auditor: "Report Viewer",
  employee: "Worker",
};

export function AdminShell({
  profile,
  counts,
  notifications,
  quickStaff,
  attendanceModes = DEFAULT_ATTENDANCE_MODES,
  children,
}: {
  profile: { id: string; full_name: string; email: string; role: string };
  counts: Counts;
  notifications: any[];
  quickStaff: any[];
  attendanceModes?: AttendanceModes;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const supabase = createClient();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [cmdQuery, setCmdQuery] = useState("");
  const [notifOpen, setNotifOpen] = useState(false);
  const [lang, setLang] = useState<"EN" | "TE" | "HI">("EN");
  const [pendingHref, setPendingHref] = useState<string | null>(null);
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({
    OVERVIEW: true,
    OPERATIONS: true,
    GOVERNANCE: true,
  });

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", "light");
    try {
      localStorage.setItem("gw-theme", "light");
    } catch {}
  }, []);

  useEffect(() => {
    setPendingHref(null);
    setMobileOpen(false);
  }, [pathname]);

  function toggleGroup(title: string) {
    setOpenGroups((prev) => ({ ...prev, [title]: !prev[title] }));
  }

  const sections = useMemo(
    () => [
      {
        title: "OVERVIEW",
        items: [
          { href: "/dashboard", label: "Overview", icon: LayoutGrid },
          { href: "/approvals", label: "Approvals Queue", icon: Inbox, badge: counts.approvals, alert: true },
          { href: "/reports", label: "Reports & Analytics", icon: BarChart3 },
        ],
      },
      {
        title: "OPERATIONS",
        items: [
          { href: "/attendance", label: "Daily Attendance", icon: Clock },
          ...(attendanceModes.qr_scan || attendanceModes.office_qr
            ? [{ href: "/qr-scan", label: "QR Center", icon: QrCode }]
            : []),
          { href: "/people", label: "Staff Directory", icon: Users },
          { href: "/rosters", label: "Shifts & Rosters", icon: CalendarRange },
          { href: "/leave", label: "Leave & Holidays", icon: CalendarCheck },
          { href: "/remote-work", label: "WFH & Field Work", icon: Briefcase, badge: counts.remote, alert: true },
          { href: "/overtime", label: "Overtime & Comp-Off", icon: Timer, badge: counts.overtime, alert: true },
          { href: "/payroll", label: "Payroll Export", icon: ReceiptIndianRupee },
        ],
      },
      {
        title: "GOVERNANCE",
        items: [
          { href: "/helpdesk", label: "Helpdesk & IDs", icon: LifeBuoy, badge: counts.helpdesk, alert: true },
          { href: "/announcements", label: "Notices & Policies", icon: Megaphone },
          ...(attendanceModes.kiosk ? [{ href: "/kiosks", label: "Gate Kiosks", icon: Tablet }] : []),
          { href: "/settings", label: "Settings & Audit", icon: ShieldCheck },
        ],
      },
    ],
    [counts, attendanceModes]
  );

  const currentPage = useMemo(() => {
    for (const s of sections) {
      for (const item of s.items) {
        if (pathname === item.href || pathname.startsWith(item.href + "/")) return item;
      }
    }
    if (pathname.startsWith("/ui-preview")) return { href: "/ui-preview", label: "UI Preview", icon: LayoutGrid };
    return { href: "/dashboard", label: "Overview", icon: LayoutGrid };
  }, [pathname, sections]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCmdOpen((v) => !v);
      } else if (e.key === "Escape") {
        setCmdOpen(false);
        setNotifOpen(false);
        setMobileOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  async function handleSignOut() {
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  }

  async function markAllRead() {
    await supabase.from("notifications").update({ is_read: true }).eq("user_id", profile.id).eq("is_read", false);
    setNotifOpen(false);
    router.refresh();
  }

  const unreadCount = notifications.filter((n) => !n.is_read).length;
  const initials = profile.full_name
    .split(" ")
    .map((s) => s[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const allNavItems = sections.flatMap((s) => s.items);
  const q = cmdQuery.trim().toLowerCase();
  const matchedPages = allNavItems.filter((i) => !q || i.label.toLowerCase().includes(q));
  const matchedStaff = quickStaff.filter(
    (s) =>
      !q ||
      s.full_name?.toLowerCase().includes(q) ||
      s.employee_code?.toLowerCase().includes(q) ||
      s.role?.toLowerCase().includes(q)
  );

  const PageIcon = currentPage.icon;

  const renderSidebarContent = (isDrawer: boolean) => {
    const isIconOnly = !isDrawer && collapsed;
    return (
      <>
        {/* Logo fixed on top */}
        <div className="h-[3.5rem] px-3 xl:px-4 border-b border-[var(--border)] flex items-center justify-between gap-2 shrink-0 bg-[var(--surface)]">
          <Link
            href="/dashboard"
            className={`flex items-center gap-2.5 min-w-0 ${
              isIconOnly ? "w-full justify-center" : "md:max-xl:w-full md:max-xl:justify-center"
            }`}
          >
            <img src="/studio-a-logo.svg" alt="Studio A Architectures" className="h-9 w-9 object-contain shrink-0" />
            {!isIconOnly && (
              <div className={`leading-tight truncate ${isDrawer ? "" : "hidden xl:block"}`}>
                <div className="text-[0.875rem] font-bold tracking-tight text-[var(--text)]">Studio A</div>
                <div className="text-[0.75rem] font-medium text-[var(--text-muted)]">Architectures</div>
              </div>
            )}
          </Link>
          {isDrawer ? (
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="h-9 w-9 rounded-[0.5rem] inline-flex items-center justify-center text-[var(--text-muted)] hover:bg-[var(--primary-soft)] cursor-pointer"
              aria-label="Close menu"
            >
              <X className="h-4 w-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setCollapsed(!collapsed)}
              title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              className="hidden xl:inline-flex h-7 w-7 rounded-[0.375rem] items-center justify-center text-[var(--text-muted)] hover:bg-[var(--primary-soft)] hover:text-[var(--text)] cursor-pointer"
            >
              {collapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
            </button>
          )}
        </div>

        {/* Scrollable menu between logo and user */}
        <nav className="flex-1 overflow-y-auto overflow-x-hidden px-2.5 xl:px-3 py-4 space-y-4">
          {sections.map((section) => {
            const isOpen = openGroups[section.title] !== false;
            return (
              <div key={section.title}>
                {!isIconOnly && (
                  <button
                    type="button"
                    onClick={() => toggleGroup(section.title)}
                    className={`w-full px-2.5 mb-1.5 items-center justify-between text-[0.75rem] font-medium tracking-[0.04em] text-[var(--text-muted)] uppercase hover:text-[var(--text)] cursor-pointer ${
                      isDrawer ? "flex" : "hidden xl:flex"
                    }`}
                  >
                    <span>{section.title}</span>
                    <ChevronDown
                      className={`h-3.5 w-3.5 transition-transform duration-150 ${
                        isOpen ? "" : "-rotate-90"
                      }`}
                    />
                  </button>
                )}
                {(isIconOnly || isOpen) && (
                  <div className="space-y-0.5">
                    {section.items.map((item) => {
                      const Icon = item.icon;
                      const active =
                        pendingHref === item.href ||
                        (!pendingHref && (pathname === item.href || pathname.startsWith(item.href + "/")));

                      return (
                        <Link
                          key={item.href}
                          href={item.href}
                          prefetch={true}
                          onClick={() => {
                            if (pathname !== item.href) setPendingHref(item.href);
                          }}
                          title={item.label}
                          className={`h-[2.125rem] max-md:h-[2.75rem] flex items-center rounded-[0.5rem] px-2.5 text-[0.875rem] transition-colors duration-150 ease-out ${
                            isIconOnly
                              ? "justify-center"
                              : isDrawer
                              ? "justify-between"
                              : "justify-center xl:justify-between"
                          } ${
                            active
                              ? "bg-[var(--primary-soft)] text-[var(--link)] font-medium"
                              : "text-[var(--secondary)] hover:bg-[var(--surface-muted)] hover:text-[var(--text)] font-normal"
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <Icon
                              className={`h-4 w-4 shrink-0 ${
                                active ? "text-[var(--link)]" : "text-[var(--text-muted)]"
                              }`}
                            />
                            {!isIconOnly && (
                              <span className={`truncate ${isDrawer ? "" : "hidden xl:inline"}`}>{item.label}</span>
                            )}
                          </div>
                          {!isIconOnly && typeof item.badge === "number" && item.badge > 0 && (
                            <span
                              className={`h-[1.25rem] rounded-[0.375rem] px-1.5 text-[0.75rem] font-medium items-center tabular-nums bg-[var(--accent-soft)] text-[var(--accent-text)] ${
                                isDrawer ? "inline-flex" : "hidden xl:inline-flex"
                              }`}
                            >
                              {item.badge}
                            </span>
                          )}
                        </Link>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </nav>

        {/* User fixed at bottom */}
        <div
          className={`p-3 border-t border-[var(--border)] flex items-center gap-2 shrink-0 bg-[var(--surface)] ${
            isIconOnly ? "justify-center" : isDrawer ? "justify-between" : "justify-center xl:justify-between"
          }`}
        >
          <Link href={`/people/${profile.id}`} className="flex items-center gap-2.5 min-w-0">
            <div className="h-8 w-8 rounded-full bg-[var(--primary-soft)] text-[var(--link)] border border-[var(--soft-border)] text-[0.75rem] font-semibold flex items-center justify-center shrink-0">
              {initials || "AD"}
            </div>
            {!isIconOnly && (
              <div className={`min-w-0 ${isDrawer ? "" : "hidden xl:block"}`}>
                <div className="text-[0.875rem] font-medium text-[var(--text)] truncate">{profile.full_name}</div>
                <div className="text-[0.75rem] text-[var(--text-muted)] truncate">
                  {ROLE_LABELS[profile.role] ?? profile.role}
                </div>
              </div>
            )}
          </Link>
          {!isIconOnly && (
            <button
              type="button"
              onClick={handleSignOut}
              title="Log Out"
              aria-label="Log Out"
              className={`h-8 w-8 rounded-[0.5rem] items-center justify-center text-[var(--text-muted)] hover:bg-[var(--danger-soft)] hover:text-[var(--danger-text)] cursor-pointer shrink-0 ${
                isDrawer ? "inline-flex" : "hidden xl:inline-flex"
              }`}
            >
              <LogOut className="h-4 w-4" />
            </button>
          )}
        </div>
      </>
    );
  };

  return (
    <div className="h-screen overflow-hidden flex bg-[var(--background)] text-[var(--text)]">
      {/* Desktop (1280+) & Tablet Rail (768-1279) Sidebar */}
      <aside
        className={`hidden md:flex h-screen shrink-0 bg-[var(--surface)] border-r border-[var(--border)] flex-col justify-between transition-[width] duration-150 ease-out ${
          collapsed ? "w-[4.25rem]" : "md:w-[4.25rem] xl:w-[15rem]"
        }`}
      >
        {renderSidebarContent(false)}
      </aside>

      {/* Mobile Bottom Sheet Menu (< md) — true mobile style, not a desktop sidebar */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex flex-col justify-end">
          <div className="fixed inset-0 bg-black/45" onClick={() => setMobileOpen(false)} />
          <div
            role="dialog"
            aria-modal="true"
            className="relative z-10 w-full max-h-[85dvh] rounded-t-[1.25rem] bg-[var(--surface)] border-t border-[var(--border)] shadow-2xl flex flex-col overflow-hidden pb-[env(safe-area-inset-bottom)]"
          >
            {/* Drag handle */}
            <div className="pt-2.5 pb-1 flex justify-center shrink-0">
              <div className="w-10 h-1 rounded-full bg-[var(--border-strong)]" />
            </div>

            {/* Header */}
            <div className="px-4 py-2.5 border-b border-[var(--border)] flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <img src="/studio-a-logo.svg" alt="Studio A Architectures" className="h-9 w-9 object-contain shrink-0" />
                <div className="leading-tight truncate">
                  <div className="text-[0.9375rem] font-bold text-[var(--text)]">Studio A</div>
                  <div className="text-[0.75rem] text-[var(--text-muted)]">Architectures</div>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setLang(lang === "EN" ? "TE" : lang === "TE" ? "HI" : "EN")}
                  className="h-9 px-3 rounded-full border border-[var(--border)] bg-[var(--surface-muted)] text-[0.75rem] font-semibold text-[var(--text)] cursor-pointer"
                >
                  {lang}
                </button>
                <button
                  type="button"
                  onClick={() => setMobileOpen(false)}
                  aria-label="Close menu"
                  className="h-9 w-9 rounded-full border border-[var(--border)] bg-[var(--surface)] inline-flex items-center justify-center text-[var(--secondary)] cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Scrollable mobile 2-column tile groups */}
            <div className="flex-1 overflow-y-auto px-4 py-4 space-y-5">
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  setCmdOpen(true);
                }}
                className="w-full h-11 rounded-[0.75rem] border border-[var(--border)] bg-[var(--surface-muted)] px-3.5 flex items-center gap-2.5 text-[0.875rem] text-[var(--text-muted)] cursor-pointer"
              >
                <Search className="h-4 w-4 shrink-0" />
                <span>Search staff or pages...</span>
              </button>

              {sections.map((section) => (
                <div key={section.title} className="space-y-2">
                  <div className="px-0.5 text-[0.75rem] font-semibold uppercase tracking-[0.05em] text-[var(--text-muted)]">
                    {section.title}
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    {section.items.map((item) => {
                      const Icon = item.icon;
                      const active =
                        pendingHref === item.href ||
                        (!pendingHref && (pathname === item.href || pathname.startsWith(item.href + "/")));
                      return (
                        <Link
                          key={item.href}
                          href={item.href}
                          prefetch={true}
                          onClick={() => {
                            if (pathname !== item.href) setPendingHref(item.href);
                            setMobileOpen(false);
                          }}
                          className={`min-h-[3.5rem] rounded-[0.75rem] border px-3 py-2.5 flex items-center gap-2.5 transition-colors duration-150 ${
                            active
                              ? "bg-[var(--primary-soft)] border-[var(--soft-border)] text-[var(--link)]"
                              : "bg-[var(--surface)] border-[var(--border)] text-[var(--text)] hover:bg-[var(--surface-muted)]"
                          }`}
                        >
                          <div
                            className={`h-8 w-8 rounded-[0.5rem] flex items-center justify-center shrink-0 ${
                              active
                                ? "bg-[var(--surface)] text-[var(--link)]"
                                : "bg-[var(--surface-muted)] text-[var(--secondary)]"
                            }`}
                          >
                            <Icon className="h-4 w-4" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="text-[0.8125rem] font-medium leading-tight truncate">{item.label}</div>
                            {typeof item.badge === "number" && item.badge > 0 && (
                              <span className="inline-block mt-0.5 text-[0.6875rem] font-semibold text-[var(--accent-text)] tabular-nums">
                                {item.badge} pending
                              </span>
                            )}
                          </div>
                        </Link>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>

            {/* Footer profile + sign out */}
            <div className="px-4 py-3 border-t border-[var(--border)] bg-[var(--surface)] flex items-center justify-between gap-3 shrink-0">
              <Link
                href={`/people/${profile.id}`}
                onClick={() => setMobileOpen(false)}
                className="flex items-center gap-2.5 min-w-0"
              >
                <div className="h-9 w-9 rounded-full bg-[var(--primary-soft)] text-[var(--link)] border border-[var(--soft-border)] text-[0.75rem] font-semibold flex items-center justify-center shrink-0">
                  {initials || "AD"}
                </div>
                <div className="min-w-0">
                  <div className="text-[0.875rem] font-semibold text-[var(--text)] truncate">{profile.full_name}</div>
                  <div className="text-[0.75rem] text-[var(--text-muted)] truncate">
                    {ROLE_LABELS[profile.role] ?? profile.role}
                  </div>
                </div>
              </Link>
              <button
                type="button"
                onClick={handleSignOut}
                className="h-9 px-3 rounded-full border border-[var(--danger-border)] bg-[var(--danger-soft)] text-[var(--danger-text)] text-[0.8125rem] font-medium inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Sign out</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0 h-screen overflow-hidden">
        {/* Sticky Top App Bar — taller 4rem on mobile, 3.5rem on desktop */}
        <header className="sticky top-0 z-30 h-[4rem] md:h-[3.5rem] shrink-0 bg-[var(--surface)] border-b border-[var(--border)] px-4 sm:px-6 md:px-8 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="md:hidden h-10 w-10 -ml-1.5 rounded-full inline-flex items-center justify-center text-[var(--text)] hover:bg-[var(--surface-muted)] cursor-pointer shrink-0"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <PageIcon className="hidden md:block h-4 w-4 text-[var(--link)] shrink-0" />
            <h1 className="text-[1.1875rem] md:text-[1.125rem] font-semibold text-[var(--text)] truncate">{currentPage.label}</h1>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setCmdOpen(true)}
              className="hidden md:inline-flex h-[2.25rem] items-center gap-2 rounded-[0.5rem] border border-[var(--border)] bg-[var(--surface)] px-3 text-[0.875rem] text-[var(--text-muted)] hover:bg-[var(--surface-muted)] cursor-pointer"
            >
              <Search className="h-4 w-4" />
              <span className="hidden md:inline">Search...</span>
              <kbd className="hidden sm:inline font-mono rounded-[0.25rem] border border-[var(--border)] bg-[var(--surface-muted)] px-1.5 py-0.5 text-[0.75rem] text-[var(--text-muted)]">
                Ctrl K
              </kbd>
            </button>

            <button
              type="button"
              onClick={() => setLang(lang === "EN" ? "TE" : lang === "TE" ? "HI" : "EN")}
              className="hidden md:inline-flex h-[2.25rem] items-center rounded-[0.5rem] border border-[var(--border)] bg-[var(--surface)] px-3 text-[0.75rem] font-medium text-[var(--secondary)] hover:bg-[var(--surface-muted)] cursor-pointer"
              title="Switch language"
            >
              {lang}
            </button>

            <div className="relative hidden md:block">
              <IconButton
                size="md"
                variant="secondary"
                onClick={() => setNotifOpen(!notifOpen)}
                aria-label="Notifications"
              >
                <Bell className="h-4 w-4 text-[var(--secondary)]" />
                {unreadCount > 0 && (
                  <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-[var(--accent)]" />
                )}
              </IconButton>

              {notifOpen && (
                <div className="fixed bottom-5 right-5 w-[min(24rem,calc(100vw-2.5rem))] rounded-[0.75rem] border border-[var(--border)] bg-[var(--surface)] shadow-xl z-50 p-4 space-y-3">
                  <div className="flex items-center justify-between border-b border-[var(--border)] pb-2.5">
                    <span className="text-[0.875rem] font-semibold text-[var(--text)]">Notifications</span>
                    <div className="flex items-center gap-3">
                      {unreadCount > 0 && (
                        <button
                          type="button"
                          onClick={markAllRead}
                          className="text-[0.75rem] font-medium text-[var(--link)] hover:underline cursor-pointer"
                        >
                          Mark all read
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setNotifOpen(false)}
                        aria-label="Close notifications"
                        className="text-[var(--muted)] hover:text-[var(--text)] cursor-pointer"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                  {notifications.length === 0 ? (
                    <p className="text-[0.875rem] text-[var(--text-muted)] py-5 text-center">No notifications yet.</p>
                  ) : (
                    <div className="max-h-72 overflow-y-auto divide-y divide-[var(--border)]">
                      {notifications.map((n) => (
                        <div key={n.id} className="py-2.5 text-[0.875rem]">
                          <div className="font-medium text-[var(--text)]">{n.title}</div>
                          <div className="text-[var(--secondary)] mt-0.5 leading-snug">{n.body}</div>
                          <div className="text-[0.75rem] text-[var(--text-muted)] mt-1">{formatIstDateTime(n.created_at)}</div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            <Link
              href={`/people/${profile.id}`}
              aria-label="My Profile"
              className="touch-target h-[2.25rem] w-[2.25rem] rounded-full border border-[var(--border)] bg-[var(--surface)] hover:bg-[var(--surface-muted)] inline-flex items-center justify-center shrink-0 transition-[background-color,border-color] duration-150 ease-out"
            >
              <User className="h-4 w-4 text-[var(--secondary)]" />
            </Link>
          </div>
        </header>

        {/* Scrollable Content with bottom nav clearance on mobile */}
        <main className="flex-1 overflow-y-auto [scrollbar-gutter:stable] pt-5 px-4 sm:pt-7 sm:px-8 lg:px-10 pb-24 md:pb-12">
          <div className="cq-region mx-auto w-full max-w-[100rem]">{children}</div>
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar (< md) */}
      <nav
        aria-label="Mobile Navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-[var(--surface)] border-t border-[var(--border)] pb-[env(safe-area-inset-bottom)]"
      >
        <div className="h-[4rem] grid grid-cols-5">
          {[
            { href: "/dashboard", label: "Overview", icon: LayoutGrid, badge: 0 },
            { href: "/attendance", label: "Attendance", icon: Clock, badge: 0 },
            { href: "/approvals", label: "Approvals", icon: Inbox, badge: counts.approvals },
            { href: "/people", label: "Staff", icon: Users, badge: 0 },
          ].map((item) => {
            const Icon = item.icon;
            const active =
              pendingHref === item.href ||
              (!pendingHref && (pathname === item.href || pathname.startsWith(item.href + "/")));
            return (
              <Link
                key={item.href}
                href={item.href}
                prefetch={true}
                onClick={() => {
                  if (pathname !== item.href) setPendingHref(item.href);
                }}
                className="flex flex-col items-center justify-center gap-0.5 min-w-0 px-1"
              >
                <div
                  className={`relative px-3.5 py-1 rounded-full transition-colors duration-150 ${
                    active ? "bg-[var(--primary-soft)] text-[var(--link)]" : "text-[var(--muted)]"
                  }`}
                >
                  <Icon className="h-5 w-5" />
                  {item.badge > 0 && (
                    <span className="absolute top-0.5 right-2 h-2 w-2 rounded-full bg-[var(--accent)] ring-2 ring-[var(--surface)]" />
                  )}
                </div>
                <span
                  className={`text-[0.6875rem] leading-tight truncate max-w-full ${
                    active ? "font-semibold text-[var(--link)]" : "font-medium text-[var(--muted)]"
                  }`}
                >
                  {item.label}
                </span>
              </Link>
            );
          })}
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="flex flex-col items-center justify-center gap-0.5 min-w-0 px-1 cursor-pointer"
          >
            <div
              className={`px-3.5 py-1 rounded-full transition-colors duration-150 ${
                mobileOpen ? "bg-[var(--primary-soft)] text-[var(--link)]" : "text-[var(--muted)]"
              }`}
            >
              <Menu className="h-5 w-5" />
            </div>
            <span
              className={`text-[0.6875rem] leading-tight ${
                mobileOpen ? "font-semibold text-[var(--link)]" : "font-medium text-[var(--muted)]"
              }`}
            >
              More
            </span>
          </button>
        </div>
      </nav>

      {/* Quick Search Dialog */}
      {cmdOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/50 flex items-start justify-center pt-20 p-4"
          onClick={() => setCmdOpen(false)}
        >
          <div
            className="w-full max-w-lg rounded-[0.75rem] bg-[var(--surface)] border border-[var(--border)] shadow-lg overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-2 border-b border-[var(--border)] px-4 h-[3rem]">
              <Search className="h-4 w-4 text-[var(--link)]" />
              <input
                autoFocus
                value={cmdQuery}
                onChange={(e) => setCmdQuery(e.target.value)}
                placeholder="Search worker name, code, or page..."
                className="flex-1 bg-transparent text-[0.875rem] outline-none text-[var(--text)] placeholder:text-[var(--text-muted)]"
              />
              <button
                type="button"
                onClick={() => setCmdOpen(false)}
                className="text-[0.75rem] text-[var(--text-muted)] cursor-pointer"
              >
                Esc
              </button>
            </div>
            <div className="max-h-80 overflow-y-auto p-2 space-y-3">
              <div>
                <div className="px-2 py-1 text-[0.75rem] font-medium uppercase tracking-[0.04em] text-[var(--text-muted)]">
                  Pages
                </div>
                {matchedPages.slice(0, 6).map((p) => (
                  <Link
                    key={p.href}
                    href={p.href}
                    onClick={() => setCmdOpen(false)}
                    className="h-[2.25rem] flex items-center gap-2.5 rounded-[0.5rem] px-3 text-[0.875rem] text-[var(--text)] hover:bg-[var(--primary-soft)] hover:text-[var(--link)]"
                  >
                    <p.icon className="h-4 w-4 text-[var(--text-muted)]" />
                    <span>{p.label}</span>
                  </Link>
                ))}
              </div>
              {matchedStaff.length > 0 && (
                <div>
                  <div className="px-2 py-1 text-[0.75rem] font-medium uppercase tracking-[0.04em] text-[var(--text-muted)]">
                    Staff Directory
                  </div>
                  {matchedStaff.slice(0, 6).map((s) => (
                    <Link
                      key={s.id}
                      href={`/people/${s.id}`}
                      onClick={() => setCmdOpen(false)}
                      className="h-[2.25rem] flex items-center justify-between rounded-[0.5rem] px-3 text-[0.875rem] text-[var(--text)] hover:bg-[var(--primary-soft)]"
                    >
                      <span className="font-medium">{s.full_name}</span>
                      <span className="font-mono text-[0.75rem] text-[var(--text-muted)]">
                        {s.employee_code || ROLE_LABELS[s.role] || s.role}
                      </span>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
