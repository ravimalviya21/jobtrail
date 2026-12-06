import {
  BarChart3,
  Building2,
  CalendarClock,
  FileText,
  KanbanSquare,
  LayoutDashboard,
  ListChecks,
  Settings,
  Users,
  type LucideIcon,
} from "lucide-react";

export type NavItem = { href: string; label: string; icon: LucideIcon; badgeKey?: "followups" };

export const NAV_ITEMS: NavItem[] = [
  { href: "/app", label: "Dashboard", icon: LayoutDashboard },
  { href: "/app/pipeline", label: "Pipeline", icon: KanbanSquare },
  { href: "/app/companies", label: "Companies", icon: Building2 },
  { href: "/app/applications", label: "Applications", icon: ListChecks, badgeKey: "followups" },
  { href: "/app/interviews", label: "Interviews", icon: CalendarClock },
  { href: "/app/resumes", label: "Resumes", icon: FileText },
  { href: "/app/contacts", label: "Contacts", icon: Users },
  { href: "/app/analytics", label: "Analytics", icon: BarChart3 },
  { href: "/app/settings", label: "Settings", icon: Settings },
];

export function isActive(pathname: string, href: string) {
  return href === "/app"
    ? pathname === "/app"
    : pathname === href || pathname.startsWith(`${href}/`);
}
