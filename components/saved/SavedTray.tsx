"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { AnimatePresence, motion } from "framer-motion";
import { Heart, X } from "lucide-react";
import { FaWhatsapp } from "react-icons/fa";
import { clearSaved, MAX_SAVED, removeSaved, useSavedDesigns } from "@/lib/saved-designs";
import { GALLERY_CATEGORIES, GALLERY_IMAGES } from "@/lib/gallery-data";
import { SITE_URL } from "@/lib/seo";
import { SAVED_EVENT, type SavedEventDetail } from "./SaveButton";

const labelFor = (src: string) => {
  const cat = GALLERY_IMAGES.find((g) => g.src === src)?.category;
  return GALLERY_CATEGORIES.find((c) => c.slug === cat)?.label ?? "Design";
};

function whatsappHref(saved: string[]) {
  const lines = saved.map((src, i) => `${i + 1}. ${labelFor(src)}: ${SITE_URL}${src}`);
  const text = [
    "Hi Ashwin Creations, I liked these designs on your website:",
    "",
    ...lines,
    "",
    "Can we discuss something similar for my home?",
  ].join("\n");
  return `https://wa.me/919822990577?text=${encodeURIComponent(text)}`;
}

/** Floating "My picks" button (bottom-left) and the panel listing saved designs. */
export default function SavedTray() {
  const saved = useSavedDesigns();
  const [open, setOpen] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [bump, setBump] = useState(0);

  // React to hearts tapped anywhere on the page.
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const on = (e: Event) => {
      const detail = (e as CustomEvent<SavedEventDetail>).detail;
      if (detail === "added") {
        setBump((b) => b + 1);
        setNotice("Saved! Tap “My picks” to send them to us.");
      } else if (detail === "full") {
        setNotice(`You can save up to ${MAX_SAVED} designs. Send these first, or remove some.`);
      } else return;
      clearTimeout(timer);
      timer = setTimeout(() => setNotice(null), 3500);
    };
    window.addEventListener(SAVED_EVENT, on);
    return () => {
      window.removeEventListener(SAVED_EVENT, on);
      clearTimeout(timer);
    };
  }, []);

  // Close on Escape.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const count = saved.length;

  return (
    <>
      {/* Floating button + toast */}
      <AnimatePresence>
        {count > 0 && !open && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            className="fixed bottom-6 left-4 sm:left-6 z-[900] flex flex-col items-start gap-2"
          >
            <AnimatePresence>
              {notice && (
                <motion.p
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  className="max-w-[240px] rounded-lg bg-[#111] text-white text-xs px-3 py-2 shadow-lg"
                >
                  {notice}
                </motion.p>
              )}
            </AnimatePresence>
            <motion.button
              key={bump}
              type="button"
              initial={{ scale: bump ? 0.85 : 1 }}
              animate={{ scale: 1 }}
              transition={{ type: "spring", stiffness: 500, damping: 15 }}
              onClick={() => setOpen(true)}
              className="flex items-center gap-2 h-12 pl-4 pr-5 rounded-full bg-[var(--brand)] text-white text-sm font-medium shadow-[0_10px_30px_-8px_rgba(129,60,149,0.8)] hover:bg-[var(--brand-dark)] transition-colors"
            >
              <Heart className="size-[18px]" fill="currentColor" />
              My picks
              <span className="ml-0.5 rounded-full bg-white text-[var(--brand)] text-xs font-semibold min-w-6 h-6 px-1.5 flex items-center justify-center">
                {count}
              </span>
            </motion.button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Panel */}
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[1000] bg-black/50 backdrop-blur-sm flex items-end sm:items-stretch sm:justify-end"
            onClick={() => setOpen(false)}
          >
            <motion.aside
              role="dialog"
              aria-modal="true"
              aria-label="My saved designs"
              initial={{ y: 40, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 40, opacity: 0 }}
              transition={{ duration: 0.25 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full sm:w-[420px] max-h-[85vh] sm:max-h-none bg-white rounded-t-2xl sm:rounded-none flex flex-col"
            >
              <div className="flex items-center justify-between px-5 py-4 border-b border-[#eee]">
                <div>
                  <p className="font-serif text-xl text-[#111]">My picks</p>
                  <p className="text-xs text-[#888]">
                    {count}{" "}saved · send them to us and we&apos;ll suggest something similar for your home
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Close"
                  className="h-9 w-9 rounded-full hover:bg-[#f3f3f3] flex items-center justify-center"
                >
                  <X className="size-5" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-4">
                {count === 0 ? (
                  <p className="text-sm text-[#777] text-center py-10">
                    No designs saved yet. Tap the heart on any photo to save it here.
                  </p>
                ) : (
                  <ul className="grid grid-cols-2 gap-3">
                    {saved.map((src) => (
                      <li key={src} className="relative">
                        <div className="relative aspect-[4/3] overflow-hidden rounded-lg">
                          <Image src={src} alt={labelFor(src)} fill sizes="200px" className="object-cover" />
                        </div>
                        <p className="mt-1 text-xs text-[#555]">{labelFor(src)}</p>
                        <button
                          type="button"
                          onClick={() => removeSaved(src)}
                          aria-label={`Remove ${labelFor(src)} photo`}
                          className="absolute top-1.5 right-1.5 h-7 w-7 rounded-full bg-black/60 hover:bg-black text-white flex items-center justify-center"
                        >
                          <X className="size-4" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {count > 0 && (
                <div className="border-t border-[#eee] p-4 space-y-2">
                  <a
                    href={whatsappHref(saved)}
                    target="_blank"
                    rel="noopener noreferrer"
                    data-lead="saved_designs_whatsapp"
                    className="flex items-center justify-center gap-2 w-full h-12 rounded-lg bg-[var(--accent-green)] hover:brightness-95 text-white text-sm font-medium transition"
                  >
                    <FaWhatsapp size={20} />
                    Send my {count} {count === 1 ? "pick" : "picks"} on WhatsApp
                  </a>
                  <button
                    type="button"
                    onClick={() => {
                      clearSaved();
                      setOpen(false);
                    }}
                    className="w-full text-xs text-[#888] hover:text-[#111] py-1"
                  >
                    Clear all
                  </button>
                </div>
              )}
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
