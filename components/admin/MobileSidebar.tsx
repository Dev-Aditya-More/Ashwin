"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Menu, Settings } from "lucide-react";
import { cn } from "@/lib/utils";
import { NAV, NavGroup } from "./Sidebar";
import { Logo } from "@/components/brand/Logo";
import { Sheet, SheetContent, SheetTrigger, SheetTitle } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";

export default function MobileSidebar() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button variant="ghost" size="icon" className="md:hidden">
          <Menu className="size-5" />
        </Button>
      </SheetTrigger>
      <SheetContent side="left" className="w-64 p-0">
        <SheetTitle className="sr-only">Navigation</SheetTitle>
        <div className="h-16 flex items-center px-5 border-b border-[var(--border)]">
          <Logo className="h-12 w-auto" />
        </div>
        <nav className="py-3 px-3 space-y-0.5">
          {NAV.map((item) => {
            const active =
              item.href === "/admin" ? pathname === "/admin" : pathname.startsWith(item.href);
            const Icon = item.icon;
            return (
              <div key={item.href}>
              <NavGroup name={item.group} />
              <Link
                href={item.href}
                onClick={() => setOpen(false)}
                className={cn(
                  "flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                  active
                    ? "bg-[var(--brand-2)]/10 text-[var(--brand-2)]"
                    : "text-[var(--text-secondary)] hover:bg-[var(--bg-2)]"
                )}
              >
                <Icon className="size-4 shrink-0" />
                {item.label}
              </Link>
              </div>
            );
          })}
          <Link
            href="/admin/settings"
            onClick={() => setOpen(false)}
            className={cn(
              "flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
              pathname.startsWith("/admin/settings")
                ? "bg-[var(--brand-2)]/10 text-[var(--brand-2)]"
                : "text-[var(--text-secondary)] hover:bg-[var(--bg-2)]"
            )}
          >
            <Settings className="size-4 shrink-0" />
            Settings
          </Link>
        </nav>
      </SheetContent>
    </Sheet>
  );
}
