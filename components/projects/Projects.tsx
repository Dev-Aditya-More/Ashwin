"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import Image from "next/image";
import Link from "next/link";
import { GALLERY_CATEGORIES, GALLERY_IMAGES } from "@/lib/gallery-data";
import { SaveButton } from "@/components/saved/SaveButton";

type Props = {
  /** Full portfolio pages (/portfolio, /portfolio/<category>): chips are real links and the grid pages in. */
  isFullPage?: boolean;
  /** On /portfolio/<category>: the category this page shows. */
  category?: string;
};

const ALL = "all";
const PAGE = 12;
const labelOf = (slug: string) => GALLERY_CATEGORIES.find((c) => c.slug === slug)?.label ?? "";
const altOf = (slug: string) => GALLERY_CATEGORIES.find((c) => c.slug === slug)?.photoAlt ?? "Interior";
const hrefOf = (slug: string) => (slug === ALL ? "/portfolio" : `/portfolio/${slug}`);

/** Homepage preview: the best couple of shots from every category, so the mix reads at a glance. */
const FEATURED = GALLERY_CATEGORIES.flatMap((c) =>
  GALLERY_IMAGES.filter((img) => img.category === c.slug).slice(0, c.slug === "living-room" || c.slug === "bedroom" ? 2 : 1)
);

export default function Projects({ isFullPage = false, category: pageCategory }: Props) {
  // Full pages are one category per URL; the homepage filters in place.
  const [homeCategory, setHomeCategory] = useState<string>(ALL);
  const category = isFullPage ? pageCategory ?? ALL : homeCategory;
  const [visibleCount, setVisibleCount] = useState(PAGE);
  const [selected, setSelected] = useState<number | null>(null);
  const touchX = useRef<number | null>(null);

  const images = useMemo(() => {
    if (!isFullPage && category === ALL) return FEATURED;
    return category === ALL ? GALLERY_IMAGES : GALLERY_IMAGES.filter((img) => img.category === category);
  }, [category, isFullPage]);

  const shown = isFullPage ? images.slice(0, visibleCount) : images.slice(0, 8);


  const step = useCallback(
    (dir: 1 | -1) => setSelected((s) => (s === null ? s : (s + dir + images.length) % images.length)),
    [images.length]
  );

  useEffect(() => {
    if (selected === null) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSelected(null);
      if (e.key === "ArrowRight") step(1);
      if (e.key === "ArrowLeft") step(-1);
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [selected, step]);

  const counts = useMemo(() => {
    const m: Record<string, number> = {};
    for (const img of GALLERY_IMAGES) m[img.category] = (m[img.category] ?? 0) + 1;
    return m;
  }, []);

  const current = selected !== null ? images[selected] : null;

  return (
    <section
      id="portfolio"
      className="w-full py-16 sm:py-20 md:py-24 px-4 sm:px-6 md:px-10 border-t border-[#E5E5E5] surface-white"
    >
      <div className="max-w-7xl mx-auto">
        {/* Heading (only on homepage) */}
        {!isFullPage && (
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            viewport={{ once: true }}
            className="mb-8 sm:mb-10"
          >
            <h2 className="font-serif text-2xl sm:text-3xl md:text-5xl text-[#111111]">Portfolio</h2>
            <span className="block w-10 h-[2px] bg-[var(--gold)] mt-3"></span>
            <p className="text-[#555555] text-xs sm:text-sm mt-3">
              Browse our work by room — living rooms, bedrooms, kitchens and more
            </p>
          </motion.div>
        )}

        {/* Category filter — scrolls sideways on phones instead of wrapping into a wall of chips */}
        <nav
          aria-label="Portfolio categories"
          className="-mx-4 px-4 sm:mx-0 sm:px-0 mb-6 sm:mb-8 flex gap-2 overflow-x-auto sm:flex-wrap [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {[{ slug: ALL, label: "All Work" }, ...GALLERY_CATEGORIES].map((c) => {
            const active = category === c.slug;
            const n = c.slug === ALL ? GALLERY_IMAGES.length : counts[c.slug];
            const cls = `shrink-0 rounded-full border px-4 py-2 text-xs sm:text-sm transition ${
              active
                ? "bg-[var(--brand)] border-[var(--brand)] text-white shadow-[0_6px_16px_-6px_rgba(129,60,149,0.6)]"
                : "bg-white border-[#E5E5E5] text-[#444] hover:border-[var(--brand)] hover:text-[var(--brand)]"
            }`;
            const inner = (
              <>
                {c.label}
                <span className={`ml-1.5 text-[10px] sm:text-xs ${active ? "text-white/75" : "text-[#999]"}`}>{n}</span>
              </>
            );
            // Full pages: crawlable links to each category page. Homepage: instant in-place filter.
            return isFullPage ? (
              <Link key={c.slug} href={hrefOf(c.slug)} scroll={false} aria-current={active ? "page" : undefined} className={cls}>
                {inner}
              </Link>
            ) : (
              <button
                key={c.slug}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  setHomeCategory(c.slug);
                  setVisibleCount(PAGE);
                }}
                className={cls}
              >
                {inner}
              </button>
            );
          })}
        </nav>

        {/* Grid — 2-up even on the smallest phones */}
        <motion.div
          key={category}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.3 }}
          className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2.5 sm:gap-5 md:gap-6"
        >
          {shown.map((img, index) => (
            <motion.div
              key={img.src}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, delay: (index % PAGE) * 0.04 }}
              className="group relative overflow-hidden rounded-lg sm:rounded-xl card-lift"
            >
              <button
                type="button"
                onClick={() => setSelected(index)}
                aria-label={`Open ${labelOf(img.category)} photo`}
                className="relative block w-full aspect-[4/5] sm:aspect-[3/4] md:aspect-[4/3] lg:aspect-[5/4] cursor-pointer text-left"
              >
                <Image
                  src={img.src}
                  alt={`${altOf(img.category)} – Ashwin Creations, Chhatrapati Sambhajinagar (photo ${index + 1})`}
                  fill
                  sizes="(max-width: 768px) 50vw, (max-width: 1024px) 33vw, 25vw"
                  className="object-cover transition-transform duration-500 ease-out group-hover:scale-105"
                />
                <span className="pointer-events-none absolute left-2 bottom-2 sm:left-3 sm:bottom-3 rounded-full bg-black/55 backdrop-blur px-2.5 py-1 text-[10px] sm:text-xs text-white opacity-90 sm:opacity-0 sm:group-hover:opacity-100 transition">
                  {labelOf(img.category)}
                </span>
              </button>
              <SaveButton src={img.src} className="absolute top-2 right-2 sm:top-3 sm:right-3" />
            </motion.div>
          ))}
        </motion.div>

        {/* Load More (full page) */}
        {isFullPage && visibleCount < images.length && (
          <div className="mt-12 flex flex-col items-center gap-2">
            <button
              onClick={() => setVisibleCount((prev) => prev + PAGE)}
              className="px-6 py-3 border border-[var(--brand)] text-[var(--brand)] text-sm btn-depth-outline bg-white hover:bg-[var(--brand)] hover:text-white transition"
            >
              Load More
            </button>
            <span className="text-xs text-[#888]">
              Showing {Math.min(visibleCount, images.length)} of {images.length}
            </span>
          </div>
        )}

        {/* View All (homepage) — carries the chosen category through */}
        {!isFullPage && (
          <div className="mt-10 flex justify-center">
            <Link
              href={hrefOf(category)}
              className="relative overflow-hidden text-xs sm:text-sm px-6 py-3 border border-[var(--brand)] text-[var(--brand)] btn-depth-outline bg-white group"
            >
              <span className="absolute inset-0 w-0 bg-[var(--brand)] transition-all duration-300 group-hover:w-full"></span>
              <span className="relative z-10 group-hover:text-white transition">
                {category === ALL
                  ? `View All ${GALLERY_IMAGES.length} Photos`
                  : `View All ${labelOf(category)} (${counts[category]})`}
              </span>
            </Link>
          </div>
        )}
      </div>

      {/* Lightbox */}
      <AnimatePresence>
        {current && selected !== null && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-[999] bg-black/85 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={() => setSelected(null)}
            onTouchStart={(e) => (touchX.current = e.touches[0].clientX)}
            onTouchEnd={(e) => {
              if (touchX.current === null) return;
              const dx = e.changedTouches[0].clientX - touchX.current;
              if (Math.abs(dx) > 50) step(dx < 0 ? 1 : -1);
              touchX.current = null;
            }}
            role="dialog"
            aria-modal="true"
            aria-label={`${labelOf(current.category)} photo ${selected + 1} of ${images.length}`}
          >
            <div className="relative max-w-5xl w-full" onClick={(e) => e.stopPropagation()}>
              <Image
                key={current.src}
                src={current.src}
                alt={`${altOf(current.category)} – Ashwin Creations, Chhatrapati Sambhajinagar`}
                width={current.width}
                height={current.height}
                className="mx-auto w-auto h-auto max-h-[80vh] max-w-full object-contain rounded-lg shadow-2xl"
                priority
              />
              <div className="mt-3 flex items-center justify-between gap-3 text-white/85 text-xs sm:text-sm">
                <span className="flex items-center gap-3">
                  <SaveButton src={current.src} size="lg" />
                  {labelOf(current.category)}
                </span>
                <span>
                  {selected + 1} / {images.length}
                </span>
              </div>
              <button
                onClick={() => setSelected(null)}
                aria-label="Close"
                className="absolute top-3 right-3 text-white text-xl bg-black/60 hover:bg-black px-3 py-1 rounded transition"
              >
                ✕
              </button>
            </div>
            {images.length > 1 && (
              <>
                <button
                  onClick={(e) => (e.stopPropagation(), step(-1))}
                  aria-label="Previous photo"
                  className="absolute left-2 sm:left-6 top-1/2 -translate-y-1/2 h-11 w-11 rounded-full bg-white/15 hover:bg-white/30 text-white text-2xl transition"
                >
                  ‹
                </button>
                <button
                  onClick={(e) => (e.stopPropagation(), step(1))}
                  aria-label="Next photo"
                  className="absolute right-2 sm:right-6 top-1/2 -translate-y-1/2 h-11 w-11 rounded-full bg-white/15 hover:bg-white/30 text-white text-2xl transition"
                >
                  ›
                </button>
              </>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
