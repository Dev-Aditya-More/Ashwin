"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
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
  Calculator,
  Receipt,
  HandCoins,
  BarChart3,
  FolderKanban,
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
  { group: "Documents", label: "Quotation", href: "/admin/quotations", icon: FileText },
  { label: "Estimate", href: "/admin/estimates", icon: Calculator },
  { label: "GST & Invoices", href: "/admin/invoices", icon: Receipt },
  { group: "Money", label: "Transactions", href: "/admin/transactions", icon: ArrowLeftRight },
  { label: "Receivables", href: "/admin/receivables", icon: HandCoins },
  { label: "Reports", href: "/admin/reports", icon: BarChart3 },
  { group: "Tools", label: "WhatsApp", href: "/admin/whatsapp", icon: MessageCircle },
  { label: "Import & Backup", href: "/admin/import", icon: Upload },
] as { group?: string; label: string; href: string; icon: typeof Users }[];

/** Small grey section heading above the first link of each group. */
export function NavGroup({ name }: { name?: string }) {
  if (!name) return null;
  return <p className="px-3 pt-4 pb-1 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">{name}</p>;
}

export default function Sidebar() {
  const pathname = usePathname();

  return (
    <aside className="hidden md:flex md:flex-col w-64 shrink-0 border-r border-[var(--border)] bg-white h-screen sticky top-0">
      <div className="h-16 flex items-center px-5 border-b border-[var(--border)]">
        <Link href="/admin" className="flex items-center">
          <Logo className="h-12 w-auto" />
        </Link>
      </div>

      <nav className="flex-1 overflow-y-auto py-3 px-3 space-y-0.5">
        {NAV.map((item) => {
          const active =
            item.href === "/admin"
              ? pathname === "/admin"
              : pathname.startsWith(item.href);
          const Icon = item.icon;
          return (
            <div key={item.href}>
            <NavGroup name={item.group} />
            <Link
              href={item.href}
              className={cn(
                "flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                active
                  ? "bg-[var(--brand-2)]/10 text-[var(--brand-2)]"
                  : "text-[var(--text-secondary)] hover:bg-[var(--bg-2)] hover:text-[var(--text-primary)]"
              )}
            >
              <Icon className="size-4 shrink-0" />
              <span className="truncate">{item.label}</span>
            </Link>
            </div>
          );
        })}
      </nav>

      <div className="p-3 border-t border-[var(--border)]">
        <Link
          href="/admin/settings"
          className={cn(
            "flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
            pathname.startsWith("/admin/settings")
              ? "bg-[var(--brand-2)]/10 text-[var(--brand-2)]"
              : "text-[var(--text-secondary)] hover:bg-[var(--bg-2)] hover:text-[var(--text-primary)]"
          )}
        >
          <Settings className="size-4 shrink-0" />
          Settings
        </Link>
      </div>
    </aside>
  );
}
