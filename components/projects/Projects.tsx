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
).filter((img) => img.src !== "/gallery/living-room-02.jpeg");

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
      className={
        isFullPage
          ? "w-full py-16 sm:py-20 md:py-24 px-4 sm:px-6 md:px-10 border-t border-[#E5E5E5] surface-white"
          : "w-full bg-[#f7f5f1] py-16 sm:py-20 md:py-24 px-4 sm:px-6 md:px-10 border-t border-[#e7e2da]"
      }
    >
      <div className="max-w-7xl mx-auto">
        {/* Heading (only on homepage) */}
        {!isFullPage && (
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            viewport={{ once: true }}
            className="mb-10 flex flex-col gap-4 sm:mb-12 md:flex-row md:items-end md:justify-between"
          >
            <h2 className="font-serif text-[clamp(2.5rem,5vw,4.5rem)] leading-[0.96] tracking-[-0.035em] text-[#171614]">
              Selected spaces
            </h2>
            <p className="max-w-lg text-sm leading-relaxed text-[#625f59] sm:text-base">
              A closer look at finished interiors, designed for everyday living
              in Chhatrapati Sambhajinagar.
            </p>
          </motion.div>
        )}

        {/* Category filter — scrolls sideways on phones instead of wrapping into a wall of chips */}
        <nav
          aria-label="Portfolio categories"
          className={`-mx-4 px-4 sm:mx-0 sm:px-0 mb-6 sm:mb-8 flex [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ${
            isFullPage
              ? "gap-2 overflow-x-auto"
              : "flex-wrap gap-5 border-b border-[#e3ded6]"
          }`}
        >
          {[{ slug: ALL, label: "All Work" }, ...GALLERY_CATEGORIES].map((c) => {
            const active = category === c.slug;
            const n = c.slug === ALL ? GALLERY_IMAGES.length : counts[c.slug];
            const cls = isFullPage
              ? `shrink-0 rounded-full border px-4 py-2 text-xs sm:text-sm transition ${
                  active
                    ? "bg-[var(--brand)] border-[var(--brand)] text-white shadow-[0_6px_16px_-6px_rgba(129,60,149,0.6)]"
                    : "bg-white border-[#E5E5E5] text-[#444] hover:border-[var(--brand)] hover:text-[var(--brand)]"
                }`
              : `shrink-0 border-b-2 px-0.5 pb-3 pt-2 text-xs sm:text-sm transition ${
                  active
                    ? "relative border-transparent text-[#171614]"
                    : "border-transparent text-[#77736c] hover:text-[#171614]"
                }`;
            const inner = (
              <>
                {c.label}
                <span
                  className={`ml-1.5 text-[10px] sm:text-xs ${
                    isFullPage
                      ? active
                        ? "text-white/75"
                        : "text-[#999]"
                      : active
                        ? "text-[var(--brand)]"
                        : "text-[#a19b91]"
                  }`}
                >
                  {n}
                </span>
              </>
            );
            // Full pages: crawlable links to each category page. Homepage: instant in-place filter.
            return isFullPage ? (
              <Link key={c.slug} href={hrefOf(c.slug)} scroll={false} aria-current={active ? "page" : undefined} className={cls}>
                {inner}
              </Link>
            ) : (
              <motion.button
                key={c.slug}
                type="button"
                aria-pressed={active}
                whileTap={{ scale: 0.96 }}
                onClick={() => {
                  setHomeCategory(c.slug);
                  setVisibleCount(PAGE);
                }}
                className={`${cls} relative focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--brand)]`}
              >
                {inner}
                {active && (
                  <motion.span
                    layoutId="homepage-portfolio-active-category"
                    className="absolute inset-x-0 bottom-0 h-0.5 bg-[var(--brand)]"
                    transition={{ type: "spring", stiffness: 420, damping: 34 }}
                  />
                )}
              </motion.button>
            );
          })}
        </nav>

        {/* Grid — 2-up even on the smallest phones */}
        <motion.div
          key={isFullPage ? category : "homepage-featured"}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.3 }}
          className={
            isFullPage
              ? "grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2.5 sm:gap-5 md:gap-6"
              : "grid gap-4"
          }
          style={
            isFullPage
              ? undefined
              : {
                  gridTemplateColumns:
                    "repeat(auto-fit, minmax(min(42vw, 19rem), 1fr))",
                }
          }
        >
          <AnimatePresence mode="popLayout">
            {shown.map((img, index) => (
            <motion.div
              key={img.src}
              layout={!isFullPage}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={isFullPage ? undefined : { opacity: 0, y: -8, scale: 0.98 }}
              transition={{
                duration: 0.3,
                delay: (index % PAGE) * 0.035,
                layout: { type: "spring", stiffness: 360, damping: 32 },
              }}
              className={`group relative overflow-hidden card-lift ${
                isFullPage ? "rounded-lg sm:rounded-xl" : "rounded-sm"
              }`}
            >
              <button
                type="button"
                onClick={() => setSelected(index)}
                aria-label={`Open ${labelOf(img.category)} photo`}
                className={`relative block w-full cursor-pointer text-left ${
                  isFullPage
                    ? "aspect-[4/5] sm:aspect-[3/4] md:aspect-[4/3] lg:aspect-[5/4]"
                    : "aspect-[4/3]"
                }`}
              >
                <Image
                  src={img.src}
                  alt={`${altOf(img.category)} – Ashwin Creations, Chhatrapati Sambhajinagar (photo ${index + 1})`}
                  fill
                  sizes={
                    isFullPage
                      ? "(max-width: 768px) 50vw, (max-width: 1024px) 33vw, 25vw"
                      : "(max-width: 640px) 50vw, (max-width: 1024px) 50vw, 33vw"
                  }
                  className="object-cover transition-transform duration-500 ease-out group-hover:scale-105"
                />
                <span
                  className={`pointer-events-none absolute text-white transition ${
                    isFullPage
                      ? "left-2 bottom-2 sm:left-3 sm:bottom-3 rounded-full bg-black/55 backdrop-blur px-2.5 py-1 text-[10px] sm:text-xs opacity-90 sm:opacity-0 sm:group-hover:opacity-100"
                      : "inset-x-0 bottom-0 bg-gradient-to-t from-black/75 to-transparent px-4 pb-4 pt-12 text-xs tracking-wide"
                  }`}
                >
                  {labelOf(img.category)}
                </span>
              </button>
              <SaveButton src={img.src} className="absolute top-2 right-2 sm:top-3 sm:right-3" />
            </motion.div>
            ))}
          </AnimatePresence>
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
              className="group inline-flex items-center gap-3 border-b border-[#171614] pb-2 text-sm text-[#171614] transition-colors hover:border-[var(--brand)] hover:text-[var(--brand)]"
            >
              {category === ALL
                ? `View all ${GALLERY_IMAGES.length} photos`
                : `View all ${labelOf(category)} (${counts[category]})`}
              <span
                aria-hidden="true"
                className="transition-transform group-hover:translate-x-1"
              >
                &rarr;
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
