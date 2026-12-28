"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Logo } from "./logo";
import { Avatar } from "@/components/ui/avatar";
import { DropdownMenu, DropdownItem, DropdownSeparator } from "@/components/ui/dropdown";
import { cn } from "@/lib/utils";
import { NotificationBell } from "@/components/notifications/notification-bell";
import {
  LayoutDashboard,
  FolderKanban,
  CalendarCheck,
  CreditCard,
  MessageSquare,
  FileText,
  Settings,
  Bell,
  LogOut,
  GraduationCap,
  Users,
  ShieldCheck,
  BookOpen,
  MoreHorizontal,
  X,
  Award,
  BarChart3,
  Library,
  CheckSquare,
  Scale,
  Building2,
  FileCheck,
  UserCog,
  UserCheck,
} from "lucide-react";

export interface DashboardNavSubItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
}

export interface DashboardShellProps {
  children: React.ReactNode;
  role?: "student" | "admin" | "mentor";
  user?: {
    id?: string;
    name: string;
    email: string;
    institution?: string;
  };
  title?: string;
}

export function DashboardShell({
  children,
  role = "student",
  user = {
    id: "",
    name: "Account",
    email: "",
    institution: "",
  },
  title = "Overview",
}: DashboardShellProps) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileMoreOpen, setMobileMoreOpen] = useState(false);

  // Student Navigation Items
  const studentNav: DashboardNavSubItem[] = [
    { label: "Overview", href: "/student", icon: LayoutDashboard },
    { label: "My Projects", href: "/student/projects", icon: FolderKanban },
    { label: "Sessions", href: "/student/sessions", icon: CalendarCheck },
    { label: "Messages", href: "/student/messages", icon: MessageSquare },
    { label: "Files and Drafts", href: "/student/files", icon: FileText },
    { label: "Chapter Reviews", href: "/student/reviews", icon: CheckSquare },
    { label: "Oral Defense Prep", href: "/student/defense-prep", icon: Award },
    { label: "Writing Velocity", href: "/student/analytics", icon: BarChart3 },
    { label: "Resource Vault", href: "/student/resources", icon: Library },
    { label: "Accelerator", href: "/student/accelerator", icon: BookOpen },
    { label: "Your Mentor", href: "/student/mentor", icon: Users },
    { label: "Billing and Plans", href: "/student/billing", icon: CreditCard },
    { label: "Settings", href: "/student/settings", icon: Settings },
  ];

  // Admin Navigation Items
  const adminNav: DashboardNavSubItem[] = [
    { label: "Operations", href: "/admin", icon: LayoutDashboard },
    { label: "Admissions Desk", href: "/admin/applications", icon: FileCheck },
    { label: "Support Requests", href: "/admin/projects", icon: FolderKanban },
    { label: "Bookings and Pool", href: "/admin/bookings", icon: CalendarCheck },
    { label: "Faculty Mentors", href: "/admin/mentors", icon: Award },
    { label: "Mentor Onboarding", href: "/admin/mentor-applications", icon: UserCheck },
    { label: "Researchers", href: "/admin/students", icon: Users },
    { label: "Quality and Disputes", href: "/admin/disputes", icon: Scale },
    { label: "Institutional B2B", href: "/admin/institutions", icon: Building2 },
    { label: "Operations Analytics", href: "/admin/analytics", icon: BarChart3 },
    { label: "Services Catalog", href: "/admin/services", icon: FileText },
    { label: "Currency and Prices", href: "/admin/prices", icon: CreditCard },
    { label: "Content and Blog", href: "/admin/blog", icon: BookOpen },
    { label: "Academic Integrity", href: "/admin/integrity", icon: ShieldCheck },
    { label: "Admin Team", href: "/admin/team", icon: UserCog },
    { label: "Platform Settings", href: "/admin/settings", icon: Settings },
  ];

  // Mentor Navigation Items
  const mentorNav: DashboardNavSubItem[] = [
    { label: "Faculty Desk", href: "/mentor", icon: LayoutDashboard },
    { label: "Doctoral Mentees", href: "/mentor/mentees", icon: Users },
    { label: "Manuscript Reviews", href: "/mentor/reviews", icon: FileText },
    { label: "Consultation Schedule", href: "/mentor/schedule", icon: CalendarCheck },
    { label: "Honorarium and Payouts", href: "/mentor/earnings", icon: CreditCard },
    { label: "Academic Integrity", href: "/mentor/integrity", icon: ShieldCheck },
    { label: "Faculty Settings", href: "/mentor/settings", icon: Settings },
  ];

  const navItems = role === "admin" ? adminNav : role === "mentor" ? mentorNav : studentNav;
  const homeHref = role === "admin" ? "/admin" : role === "mentor" ? "/mentor" : "/student";

  return (
    <div className="min-h-screen bg-paper flex flex-col md:flex-row text-tone-body overflow-x-hidden max-w-full">
      {/* Left Sidebar (Desktop / Tablet) */}
      <aside
        data-tone="navy-deep"
        className={cn(
          "hidden md:flex flex-col justify-between tone-navy-deep bg-navy-deep text-tone-body border-r border-tone-rule transition-all duration-200 z-30 shrink-0",
          collapsed ? "w-16" : "w-64"
        )}
      >
        <div>
          {/* Sidebar Top: Logo Symbol / Full */}
          <div className="h-16 flex items-center px-4 border-b border-tone-rule justify-between">
            {collapsed ? (
              <Logo variant="symbol" href={homeHref} />
            ) : (
              <div className="flex items-center gap-2">
                <Logo variant="full-white" href={homeHref} />
                <span className="text-[10px] uppercase tracking-wider px-1.5 py-0.5 bg-white/10 text-tone-body rounded-[2px]">
                  {role}
                </span>
              </div>
            )}
            <button
              type="button"
              onClick={() => setCollapsed(!collapsed)}
              title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              className="text-tone-muted hover:text-white p-1"
            >
              <span className="text-xs">{collapsed ? "→" : "←"}</span>
            </button>
          </div>

          {/* Navigation Links */}
          <nav className="p-3 space-y-1" aria-label="Dashboard navigation">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  title={collapsed ? item.label : undefined}
                  className={cn(
                    "flex items-center gap-3 px-3 py-2.5 text-xs font-medium rounded-[2px] transition-colors duration-150",
                    isActive
                      ? "bg-white/10 text-white font-semibold border-l-2 border-l-gold"
                      : "text-tone-muted hover:bg-white/5 hover:text-white"
                  )}
                >
                  <Icon className="h-4 w-4 shrink-0 text-tone-body" />
                  {!collapsed && <span>{item.label}</span>}
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Sidebar Bottom: Back to Public Site and Academic Code Note */}
        <div className="p-3 border-t border-tone-rule">
          {!collapsed && (
            <div className="p-2.5 bg-white/5 border border-tone-rule rounded-[2px] mb-2 text-[11px] text-tone-muted">
              <span className="font-semibold text-gold block mb-0.5">Integrity reminder</span>
              Mentors provide coaching only; all manuscript authorship remains strictly yours.
            </div>
          )}
          <Link
            href="/"
            className="flex items-center gap-3 px-3 py-2 text-xs text-tone-muted hover:text-white transition-colors"
          >
            <GraduationCap className="h-4 w-4 shrink-0" />
            {!collapsed && <span>View public site</span>}
          </Link>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 overflow-x-hidden">
        {/* Top Header Bar */}
        <header className="h-14 sm:h-16 bg-white border-b border-tone-rule px-3.5 sm:px-6 flex items-center justify-between gap-2 sticky top-0 z-20">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMoreOpen(true)}
              aria-label="Open workspace navigation"
              className="md:hidden p-1.5 border border-tone-rule rounded-[2px] text-navy hover:bg-cream active:scale-95 transition-all shrink-0 cursor-pointer"
            >
              <MoreHorizontal className="h-4 w-4" />
            </button>
            <span className="md:hidden text-[9px] uppercase tracking-wider font-mono font-semibold px-1.5 py-0.5 bg-navy-deep text-gold rounded-[2px] shrink-0">
              {role}
            </span>
            <h1 className="font-serif text-base sm:text-xl font-medium text-tone-heading truncate">
              {title}
            </h1>
          </div>

          {/* Right Header items: Notifications and Profile Dropdown */}
          <div className="flex items-center gap-2 sm:gap-4 shrink-0">
            {/* Realtime Notification Bell */}
            <NotificationBell userId={user.id} role={role} />

            {/* Profile Menu Dropdown */}
            <DropdownMenu
              trigger={
                <div className="flex items-center gap-2.5 cursor-pointer select-none">
                  <Avatar name={user.name} size="sm" />
                  <div className="hidden sm:block text-left text-xs leading-tight">
                    <span className="font-semibold text-tone-heading block">{user.name}</span>
                    <span className="text-[10px] text-tone-muted block max-w-[160px] truncate">
                      {user.email || user.institution}
                    </span>
                  </div>
                </div>
              }
            >
              <div className="px-4 py-2 border-b border-tone-rule">
                <span className="block text-xs font-semibold text-tone-heading">{user.name}</span>
                {user.email && (
                  <span className="block text-[11px] text-tone-muted truncate">{user.email}</span>
                )}
                {user.institution && (
                  <span className="block text-[10px] text-stone-400 truncate mt-0.5">{user.institution}</span>
                )}
              </div>
              <DropdownItem onClick={() => { 
                window.location.href = role === "admin" ? "/admin/settings" : role === "mentor" ? "/mentor/settings" : "/student/settings"; 
              }}>
                Account Profile and Settings
              </DropdownItem>
              <DropdownItem onClick={() => { 
                window.location.href = role === "admin" ? "/admin/settings" : role === "mentor" ? "/mentor/settings" : "/student/settings?tab=notifications"; 
              }}>
                Notification Preferences
              </DropdownItem>
              <DropdownSeparator />
              <DropdownItem
                onClick={async () => {
                  await fetch("/api/auth/signout", { method: "POST" });
                  window.location.href = "/login?message=signed_out";
                }}
                className="text-error hover:text-error hover:bg-error/5"
              >
                <LogOut className="h-3.5 w-3.5 mr-2" />
                <span>Sign out</span>
              </DropdownItem>
            </DropdownMenu>
          </div>
        </header>

        {/* Page Content Body */}
        <main className="flex-1 p-3.5 sm:p-6 md:p-8 pb-24 md:pb-8 max-w-6xl w-full mx-auto min-w-0">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Tab Bar */}
      <nav
        aria-label="Mobile Navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 h-16 pb-[env(safe-area-inset-bottom)] bg-navy-deep border-t border-white/10 z-40 flex items-center justify-around px-1"
      >
        {navItems.slice(0, 4).map((item) => {
          const Icon = item.icon;
          const isActive = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex-1 min-w-0 flex flex-col items-center justify-center text-[10px] font-medium py-1.5 px-1 rounded-[4px] transition-all active:scale-95",
                isActive ? "bg-gold/15 text-gold font-semibold" : "text-white/65 hover:text-white"
              )}
            >
              <Icon className="h-4 w-4 mb-0.5 shrink-0" />
              <span className="truncate max-w-full">{item.label}</span>
            </Link>
          );
        })}

        {/* More Tab Button */}
        <button
          type="button"
          onClick={() => setMobileMoreOpen(true)}
          className={cn(
            "flex-1 min-w-0 flex flex-col items-center justify-center text-[10px] font-medium py-1.5 px-1 rounded-[4px] transition-all active:scale-95 cursor-pointer",
            navItems.slice(4).some((i) => pathname === i.href) || mobileMoreOpen
              ? "bg-gold/15 text-gold font-semibold"
              : "text-white/65 hover:text-white"
          )}
          aria-label="More navigation options"
        >
          <MoreHorizontal className="h-4 w-4 mb-0.5 shrink-0" />
          <span>More</span>
        </button>
      </nav>

      {/* Mobile "More" Drawer / Slide-Over Sheet */}
      {mobileMoreOpen && (
        <div
          className="md:hidden fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex flex-col justify-end"
          role="dialog"
          aria-modal="true"
          aria-label="Additional Navigation"
          onClick={() => setMobileMoreOpen(false)}
        >
          <div
            className="bg-navy-deep text-white border-t border-white/15 rounded-t-xl p-5 pb-[calc(1.5rem+env(safe-area-inset-bottom))] space-y-4 max-h-[85vh] overflow-y-auto shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Drag Handle */}
            <div className="w-10 h-1 bg-white/25 rounded-full mx-auto -mt-1 mb-2" aria-hidden="true" />

            <div className="flex items-center justify-between pb-3 border-b border-white/10">
              <div>
                <span className="text-xs uppercase tracking-wider font-semibold text-gold block">
                  Workspace Menu
                </span>
                {user.email && (
                  <span className="text-[11px] text-white/60 block truncate max-w-[240px]">
                    {user.email}
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => setMobileMoreOpen(false)}
                className="p-2 text-white/70 hover:text-white border border-white/15 rounded-[2px] active:scale-95 transition-all cursor-pointer"
                aria-label="Close menu"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {navItems.slice(4).map((item) => {
                const Icon = item.icon;
                const isActive = pathname === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileMoreOpen(false)}
                    className={cn(
                      "flex items-center gap-2.5 px-3 py-3 text-xs font-medium rounded-[3px] border transition-all active:scale-[0.98]",
                      isActive
                        ? "bg-gold/15 border-gold/50 text-gold font-semibold"
                        : "bg-white/5 border-white/10 text-white/85 hover:bg-white/10 hover:text-white"
                    )}
                  >
                    <Icon className="h-4 w-4 shrink-0 text-current" />
                    <span className="truncate">{item.label}</span>
                  </Link>
                );
              })}
            </div>

            <div className="pt-3 border-t border-white/10 space-y-2.5">
              <div className="p-3 bg-white/5 border border-white/10 rounded-[2px] text-xs text-white/70">
                <span className="font-semibold text-gold block mb-0.5">Integrity reminder</span>
                Mentors provide coaching only; all manuscript authorship remains strictly yours.
              </div>

              <div className="flex items-center justify-between gap-2 pt-1">
                <Link
                  href="/"
                  onClick={() => setMobileMoreOpen(false)}
                  className="flex items-center gap-2 px-3 py-2 text-xs text-white/75 hover:text-white transition-colors"
                >
                  <GraduationCap className="h-4 w-4" />
                  <span>Public Site</span>
                </Link>

                <button
                  type="button"
                  onClick={async () => {
                    await fetch("/api/auth/signout", { method: "POST" });
                    window.location.href = "/login?message=signed_out";
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs text-red-300 hover:text-red-200 border border-red-400/30 rounded-[2px] active:scale-95 transition-all cursor-pointer"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>Sign out</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

