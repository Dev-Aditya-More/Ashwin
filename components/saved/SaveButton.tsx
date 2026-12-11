"use client";

import { Heart } from "lucide-react";
import { toggleSaved, useSavedDesigns } from "@/lib/saved-designs";
import { cn } from "@/lib/utils";

/** Fired so the tray can react: "added" pops it open-ish, "full" shows the limit message. */
export const SAVED_EVENT = "saved-designs";
export type SavedEventDetail = "added" | "removed" | "full";

export function SaveButton({ src, className, size = "md" }: { src: string; className?: string; size?: "md" | "lg" }) {
  const saved = useSavedDesigns().includes(src);

  return (
    <button
      type="button"
      aria-pressed={saved}
      aria-label={saved ? "Remove from my picks" : "Save to my picks"}
      title={saved ? "Saved to your picks" : "Save this design"}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        const ok = toggleSaved(src);
        const detail: SavedEventDetail = !ok ? "full" : saved ? "removed" : "added";
        window.dispatchEvent(new CustomEvent<SavedEventDetail>(SAVED_EVENT, { detail }));
      }}
      className={cn(
        "flex items-center justify-center rounded-full backdrop-blur transition active:scale-90",
        size === "lg" ? "h-11 w-11" : "h-9 w-9",
        saved ? "bg-white text-[var(--brand)] shadow-md" : "bg-black/45 text-white hover:bg-black/65",
        className
      )}
    >
      <Heart className={size === "lg" ? "size-5" : "size-[18px]"} fill={saved ? "currentColor" : "none"} strokeWidth={2} />
    </button>
  );
}
