import {
  BookOpen,
  Building2,
  CalendarDays,
  CalendarRange,
  ChevronDown,
  ClipboardCheck,
  Clock3,
  FileClock,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Menu,
  ScrollText,
  ShieldCheck,
  UserCog,
  Users,
  X,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { LucideIcon } from "lucide-react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import { useReferenceData } from "@/context/ReferenceDataContext";
import { appName, collegeName } from "@/lib/env";
import { cn } from "@/lib/utils";
import { Avatar, RoleBadge } from "@/components/ui/Card";
import { Select } from "@/components/ui/Input";
import type { StaffRole } from "@/types/domain";

interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  end?: boolean;
}

interface NavGroup {
  title: string;
  items: NavItem[];
}

const principalNav: NavGroup[] = [
  {
    title: "Monitoring",
    items: [
      { to: "/principal", label: "College overview", icon: LayoutDashboard, end: true },
      { to: "/monitor", label: "Attendance monitor", icon: ShieldCheck },
      { to: "/corrections", label: "Correction log", icon: FileClock },
    ],
  },
  {
    title: "College setup",
    items: [
      { to: "/settings/academic-years", label: "Academic years", icon: CalendarRange },
      { to: "/settings/schedule", label: "Bell schedule", icon: Clock3 },
      { to: "/directory", label: "Staff directory", icon: UserCog },
    ],
  },
];

const hodNav: NavGroup[] = [
  {
    title: "Branch",
    items: [
      { to: "/branch", label: "Branch overview", icon: LayoutDashboard, end: true },
      { to: "/attendance", label: "Attendance registers", icon: ClipboardCheck },
      { to: "/monitor", label: "Attendance monitor", icon: ShieldCheck },
      { to: "/corrections", label: "Correction log", icon: FileClock },
    ],
  },
  {
    title: "Manage",
    items: [
      { to: "/students", label: "Students", icon: GraduationCap },
      { to: "/faculty", label: "Faculty & invites", icon: Users },
      { to: "/subjects", label: "Subjects", icon: BookOpen },
      { to: "/assignments", label: "Teaching assignments", icon: CalendarDays },
      { to: "/timetable", label: "Timetable", icon: CalendarDays },
    ],
  },
];

const facultyNav: NavGroup[] = [
  {
    title: "Teaching",
    items: [
      { to: "/attendance", label: "My classes", icon: ClipboardCheck },
      { to: "/timetable", label: "My timetable", icon: CalendarDays },
      { to: "/my-registers", label: "Submitted registers", icon: ScrollText },
    ],
  },
];

function navFor(role: StaffRole): NavGroup[] {
  if (role === "principal") return principalNav;
  if (role === "hod") return hodNav;
  return facultyNav;
}

export function AppLayout() {
  const { profile, signOut } = useAuth();
  const { academicYears, selectedAcademicYearId, setSelectedAcademicYearId } = useReferenceData();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const location = useLocation();

  useEffect(() => {
    setMobileOpen(false);
    setMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!menuOpen) return;
    const handler = (event: MouseEvent) => {
      if (!menuRef.current?.contains(event.target as Node)) setMenuOpen(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [menuOpen]);

  if (!profile) return null;
  const groups = navFor(profile.role);
  const activeLabel =
    groups.flatMap((group) => group.items).find((item) =>
      item.end ? location.pathname === item.to : location.pathname.startsWith(item.to),
    )?.label ?? "Workspace";

  return (
    <div className="min-h-screen bg-slate-50">
      {mobileOpen ? (
        <div
          className="fixed inset-0 z-30 bg-slate-950/40 backdrop-blur-sm lg:hidden"
          onClick={() => setMobileOpen(false)}
          aria-hidden
        />
      ) : null}

      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-40 flex w-72 flex-col bg-brand-950 text-brand-50 transition-transform duration-200 lg:translate-x-0",
          mobileOpen ? "translate-x-0" : "-translate-x-full",
        )}
      >
        <div className="flex items-center justify-between px-5 py-5">
          <Link to="/" className="flex items-center gap-3">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-brand-400 text-brand-950 shadow-lg shadow-brand-950/40">
              <GraduationCap className="h-5 w-5" />
            </span>
            <span>
              <span className="block text-base font-semibold tracking-tight text-white">{appName}</span>
              <span className="block text-[11px] text-brand-200/80">{collegeName}</span>
            </span>
          </Link>
          <button
            type="button"
            className="rounded-lg p-2 text-brand-100 hover:bg-white/10 lg:hidden"
            onClick={() => setMobileOpen(false)}
            aria-label="Close navigation"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mx-5 mb-4 rounded-xl border border-white/10 bg-white/5 p-3">
          <div className="flex items-center gap-2.5">
            <Avatar name={profile.full_name} className="bg-brand-400/20 text-brand-100" />
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-white">{profile.full_name}</p>
              <div className="mt-0.5 flex items-center gap-1.5">
                <RoleBadge role={profile.role} />
                {profile.branch ? (
                  <span className="truncate text-[10px] font-medium uppercase tracking-wide text-brand-200/70">
                    {profile.branch.code}
                  </span>
                ) : null}
              </div>
            </div>
          </div>
        </div>

        <nav className="sidebar-scroll flex-1 overflow-y-auto px-3 pb-4" aria-label="Main navigation">
          {groups.map((group) => (
            <div key={group.title} className="mb-5">
              <p className="px-3 pb-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-brand-300/60">
                {group.title}
              </p>
              <ul className="space-y-1">
                {group.items.map((item) => (
                  <li key={item.to}>
                    <NavLink
                      to={item.to}
                      end={item.end}
                      className={({ isActive }) =>
                        cn(
                          "group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors",
                          isActive
                            ? "bg-brand-400/15 text-white ring-1 ring-inset ring-brand-300/20"
                            : "text-brand-100/75 hover:bg-white/5 hover:text-white",
                        )
                      }
                    >
                      <item.icon className="h-4 w-4 shrink-0" aria-hidden />
                      {item.label}
                    </NavLink>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>

        <div className="border-t border-white/10 px-4 py-4">
          {academicYears.length > 0 ? (
            <label className="block">
              <span className="mb-1.5 block text-[10px] font-semibold uppercase tracking-wider text-brand-300/70">
                Academic year
              </span>
              <Select
                value={selectedAcademicYearId}
                onChange={(event) => setSelectedAcademicYearId(event.target.value)}
                className="border-white/10 bg-white/5 text-white hover:border-white/20 focus:border-brand-300 focus:ring-brand-300/20"
              >
                {academicYears.map((year) => (
                  <option key={year.id} value={year.id} className="text-slate-900">
                    {year.label}
                    {year.is_active ? " · Active" : ""}
                  </option>
                ))}
              </Select>
            </label>
          ) : null}
          <p className="mt-3 flex items-center gap-1.5 text-[10px] text-brand-200/50">
            <Clock3 className="h-3 w-3" /> All times in Asia/Kolkata
          </p>
        </div>
      </aside>

      <div className="lg:pl-72">
        <header className="sticky top-0 z-20 border-b border-slate-200/80 bg-white/85 backdrop-blur">
          <div className="flex h-16 items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
                onClick={() => setMobileOpen(true)}
                aria-label="Open navigation"
              >
                <Menu className="h-5 w-5" />
              </button>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-slate-900">{activeLabel}</p>
                <p className="hidden text-[11px] text-slate-500 sm:block">
                  {profile.branch ? profile.branch.name : collegeName}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <div className="relative" ref={menuRef}>
                <button
                  type="button"
                  onClick={() => setMenuOpen((open) => !open)}
                  className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white py-1.5 pl-1.5 pr-2.5 text-left shadow-sm transition hover:border-slate-300"
                  aria-expanded={menuOpen}
                  aria-haspopup="menu"
                >
                  <Avatar name={profile.full_name} className="h-8 w-8" />
                  <span className="hidden sm:block">
                    <span className="block max-w-[140px] truncate text-xs font-semibold text-slate-800">
                      {profile.full_name}
                    </span>
                    <span className="block text-[10px] capitalize text-slate-500">{profile.role}</span>
                  </span>
                  <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
                </button>
                {menuOpen ? (
                  <div
                    role="menu"
                    className="absolute right-0 mt-2 w-60 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-lift animate-fade-in"
                  >
                    <div className="border-b border-slate-100 px-4 py-3">
                      <p className="text-sm font-semibold text-slate-900">{profile.full_name}</p>
                      <p className="truncate text-xs text-slate-500">{profile.email}</p>
                      <div className="mt-2 flex items-center gap-1.5">
                        <RoleBadge role={profile.role} />
                        {profile.branch ? (
                          <span className="text-[10px] font-medium text-slate-500">{profile.branch.name}</span>
                        ) : null}
                      </div>
                    </div>
                    <div className="p-1.5">
                      <Link
                        to={profile.role === "principal" ? "/directory" : profile.role === "hod" ? "/faculty" : "/my-registers"}
                        className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-slate-600 hover:bg-slate-50"
                        role="menuitem"
                      >
                        <Building2 className="h-4 w-4" />
                        {profile.role === "faculty" ? "My registers" : "Staff directory"}
                      </Link>
                      <button
                        type="button"
                        onClick={() => void signOut()}
                        className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-rose-600 hover:bg-rose-50"
                        role="menuitem"
                      >
                        <LogOut className="h-4 w-4" />
                        Sign out
                      </button>
                    </div>
                  </div>
                ) : null}
              </div>
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1500px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
