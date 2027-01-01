"use client";

import { useEffect, useState } from "react";
import { PanelLeftClose, PanelLeftOpen } from "lucide-react";

/** localStorage key; the layout's inline script reads it before paint so the page never jumps. */
const PINNED_KEY = "admin-sidebar-pinned";

/**
 * Keeps the desktop menu open beside the page, or lets it hide so the page gets the whole width (Ctrl+B / ⌘B too).
 * Hidden is the normal state: the menu then slides in when the pointer reaches the left edge. Screens without a
 * pointer use this button. The state lives on <html data-sidebar="open"> and is remembered on this device.
 */
export function SidebarToggle() {
  const [pinned, setPinned] = useState(false);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- read once after mount so server and client HTML match
    setPinned(document.documentElement.dataset.sidebar === "open");
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === "b") {
        e.preventDefault();
        setPinned((p) => apply(!p));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const Icon = pinned ? PanelLeftClose : PanelLeftOpen;
  return (
    <button
      type="button"
      onClick={() => setPinned((p) => apply(!p))}
      title={pinned ? "Hide menu (Ctrl+B)" : "Keep menu open (Ctrl+B)"}
      aria-label={pinned ? "Hide menu" : "Keep menu open"}
      aria-pressed={pinned}
      className="hidden md:inline-flex items-center justify-center size-9 shrink-0 rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-2)] hover:text-[var(--text-primary)]"
    >
      <Icon className="size-5" />
    </button>
  );
}

function apply(pinned: boolean) {
  if (pinned) document.documentElement.dataset.sidebar = "open";
  else delete document.documentElement.dataset.sidebar;
  try {
    localStorage.setItem(PINNED_KEY, pinned ? "1" : "0");
  } catch {}
  return pinned;
}
