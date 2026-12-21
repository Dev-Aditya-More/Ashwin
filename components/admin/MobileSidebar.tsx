"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Menu, Settings } from "lucide-react";
import { NavLinks, navLinkClass } from "./Sidebar";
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
      <SheetContent side="left" className="w-64 p-0 flex flex-col">
        <SheetTitle className="sr-only">Navigation</SheetTitle>
        <div className="h-16 flex items-center px-5 border-b border-[var(--border)]">
          <Logo className="h-12 w-auto" />
        </div>
        <nav className="flex-1 overflow-y-auto py-3 px-3">
          <NavLinks onNavigate={() => setOpen(false)} />
          <div className="mt-3 pt-3 border-t border-[var(--border)]">
            <Link href="/admin/settings" onClick={() => setOpen(false)} className={navLinkClass(pathname.startsWith("/admin/settings"))}>
              <Settings className="size-4 shrink-0" />
              Settings
            </Link>
          </div>
        </nav>
      </SheetContent>
    </Sheet>
  );
}
