"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import {
  LayoutDashboard,
  Users,
  HardHat,
  Truck,
  ArrowLeftRight,
  MessageCircle,
  Settings,
  Sparkles,
  Upload,
  FileText,
  Ruler,
  Calculator,
  Receipt,
  HandCoins,
  IndianRupee,
  BarChart3,
  FolderKanban,
  ChevronDown,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Logo } from "@/components/brand/Logo";

/** Sidebar links, in groups so related pages sit together. `group` starts a new labelled section. */
export const NAV = [
  { label: "Dashboard", href: "/admin", icon: LayoutDashboard },
  { label: "AI Assistant", href: "/admin/assistant", icon: Sparkles },
  { group: "Parties", label: "Clients", href: "/admin/clients", icon: Users },
  { label: "Labour", href: "/admin/labour", icon: HardHat },
  { label: "Vendors", href: "/admin/vendors", icon: Truck },
  { label: "Projects", href: "/admin/projects", icon: FolderKanban },
  { group: "Documents", label: "Measurement Book", href: "/admin/measurements", icon: Ruler },
  { label: "Quotation", href: "/admin/quotations", icon: FileText },
  { label: "Estimate", href: "/admin/estimates", icon: Calculator },
  { label: "GST & Invoices", href: "/admin/invoices", icon: Receipt },
  { group: "Money", label: "Income & Expenses", href: "/admin/expenses", icon: IndianRupee },
  { label: "Transactions", href: "/admin/transactions", icon: ArrowLeftRight },
  { label: "Receivables", href: "/admin/receivables", icon: HandCoins },
  { label: "Reports", href: "/admin/reports", icon: BarChart3 },
  { group: "Tools", label: "WhatsApp", href: "/admin/whatsapp", icon: MessageCircle },
  { label: "Import & Backup", href: "/admin/import", icon: Upload },
] as { group?: string; label: string; href: string; icon: typeof Users }[];

type NavItem = (typeof NAV)[number];
type NavSection = { name?: string; items: NavItem[] };

/** NAV split at each `group`: the first section (no heading) always shows, the others fold open and closed. */
const SECTIONS: NavSection[] = NAV.reduce<NavSection[]>((out, item) => {
  if (item.group || out.length === 0) out.push({ name: item.group, items: [] });
  out[out.length - 1].items.push(item);
  return out;
}, []);

const OPEN_KEY = "admin-nav-open";

const isActive = (pathname: string, href: string) => (href === "/admin" ? pathname === "/admin" : pathname.startsWith(href));

export const navLinkClass = (active: boolean) =>
  cn(
    "flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
    active
      ? "bg-[var(--brand-2)]/10 text-[var(--brand-2)]"
      : "text-[var(--text-secondary)] hover:bg-[var(--bg-2)] hover:text-[var(--text-primary)]"
  );

/**
 * The menu links, used by the desktop sidebar and the phone drawer. Parties / Documents / Money / Tools are
 * dropdowns so the list stays short on a phone. The section holding the current page is always open; which
 * other sections are open is remembered on this device.
 */
export function NavLinks({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  const current = SECTIONS.find((s) => s.name && s.items.some((i) => isActive(pathname, i.href)))?.name;
  const [saved, setSaved] = useState<string[]>([]);
  const [closedCurrent, setClosedCurrent] = useState<string | null>(null);

  useEffect(() => {
    try {
      const v = JSON.parse(localStorage.getItem(OPEN_KEY) ?? "[]");
      // eslint-disable-next-line react-hooks/set-state-in-effect -- read once after mount so server and client HTML match
      if (Array.isArray(v)) setSaved(v.filter((x) => typeof x === "string"));
    } catch {}
  }, []);

  const isOpen = (name: string) => saved.includes(name) || (name === current && closedCurrent !== current);
  const toggle = (name: string) => {
    const open = isOpen(name);
    if (name === current) setClosedCurrent(open ? name : null);
    const next = open ? saved.filter((x) => x !== name) : [...saved, name];
    setSaved(next);
    try {
      localStorage.setItem(OPEN_KEY, JSON.stringify(next));
    } catch {}
  };

  return (
    <>
      {SECTIONS.map((section) => {
        const links = section.items.map((item) => {
          const Icon = item.icon;
          return (
            <Link key={item.href} href={item.href} onClick={onNavigate} className={navLinkClass(isActive(pathname, item.href))}>
              <Icon className="size-4 shrink-0" />
              <span className="truncate">{item.label}</span>
            </Link>
          );
        });
        if (!section.name) return <div key="top" className="space-y-0.5">{links}</div>;
        const open = isOpen(section.name);
        const id = `nav-${section.name.toLowerCase()}`;
        return (
          <div key={section.name} className="pt-2">
            <button
              type="button"
              onClick={() => toggle(section.name!)}
              aria-expanded={open}
              aria-controls={id}
              className="w-full flex items-center justify-between rounded-md px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)] hover:bg-[var(--bg-2)] hover:text-[var(--text-primary)]"
            >
              {section.name}
              <ChevronDown className={cn("size-3.5 transition-transform", open ? "" : "-rotate-90")} />
            </button>
            <div id={id} hidden={!open} className="space-y-0.5 pt-0.5">
              {links}
            </div>
          </div>
        );
      })}
    </>
  );
}

export default function Sidebar() {
  const pathname = usePathname();

  return (
    // Hidden off the left edge until the pointer reaches it; stays put while pinned (see globals.css, SidebarToggle).
    <div className="admin-sidebar-wrap hidden shrink-0 print:hidden md:block">
    <span aria-hidden className="admin-sidebar-handle" />
    <aside className="admin-sidebar flex h-screen w-64 flex-col border-r border-[var(--border)] bg-white">
      <div className="h-16 flex items-center px-5 border-b border-[var(--border)]">
        <Link href="/admin" className="flex items-center">
          <Logo className="h-12 w-auto" />
        </Link>
      </div>

      <nav className="flex-1 overflow-y-auto py-3 px-3">
        <NavLinks />
      </nav>

      <div className="p-3 border-t border-[var(--border)]">
        <Link href="/admin/settings" className={navLinkClass(pathname.startsWith("/admin/settings"))}>
          <Settings className="size-4 shrink-0" />
          Settings
        </Link>
      </div>
    </aside>
    </div>
  );
}
