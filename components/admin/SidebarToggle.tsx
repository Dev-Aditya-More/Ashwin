"use client";

import { useEffect, useState } from "react";
import { PanelLeftClose, PanelLeftOpen } from "lucide-react";

/** localStorage key; the layout's inline script reads it before paint so the page never jumps. */
export const SIDEBAR_KEY = "admin-sidebar";

/**
 * Hides / shows the desktop sidebar so the page gets the whole screen width (Ctrl+B / ⌘B too).
 * The state lives on <html data-sidebar="collapsed"> and is remembered on this device.
 */
export function SidebarToggle() {
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- read once after mount so server and client HTML match
    setCollapsed(document.documentElement.dataset.sidebar === "collapsed");
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === "b") {
        e.preventDefault();
        setCollapsed((c) => apply(!c));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const Icon = collapsed ? PanelLeftOpen : PanelLeftClose;
  return (
    <button
      type="button"
      onClick={() => setCollapsed((c) => apply(!c))}
      title={collapsed ? "Show sidebar (Ctrl+B)" : "Hide sidebar (Ctrl+B)"}
      aria-label={collapsed ? "Show sidebar" : "Hide sidebar"}
      aria-pressed={collapsed}
      className="hidden md:inline-flex items-center justify-center size-9 shrink-0 rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-2)] hover:text-[var(--text-primary)]"
    >
      <Icon className="size-5" />
    </button>
  );
}

function apply(collapsed: boolean) {
  if (collapsed) document.documentElement.dataset.sidebar = "collapsed";
  else delete document.documentElement.dataset.sidebar;
  try {
    localStorage.setItem(SIDEBAR_KEY, collapsed ? "collapsed" : "open");
  } catch {}
  return collapsed;
}
