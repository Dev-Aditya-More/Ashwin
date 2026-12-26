"use client";

import { motion, useReducedMotion } from "framer-motion";
import SocialLinks from "../ui/SocialLinks";
import Image from "next/image";
import { ArrowUpRight, Phone } from "lucide-react";

export default function Home() {
  const shouldReduceMotion = useReducedMotion();
  const phoneNumber = "+919822990577";

  const handleCallClick = () => {
    if (typeof window === "undefined") return;

    const isMobile =
      /Android|iPhone|iPad|iPod|Opera Mini|IEMobile|WPDesktop/i.test(
        navigator.userAgent,
      );

    if (isMobile) {
      window.location.href = `tel:${phoneNumber}`;
    } else {
      navigator.clipboard.writeText(phoneNumber);
      alert(`Number copied: ${phoneNumber}`);
    }
  };

  return (
    <section
      id="home"
      className="relative flex min-h-[92svh] w-full items-end overflow-hidden bg-[#111111] md:min-h-[94vh] md:portrait:min-h-[85vw]"
    >
      <motion.div
        className="absolute inset-0 z-0"
        initial={shouldReduceMotion ? false : { scale: 1.04 }}
        animate={{ scale: 1 }}
        transition={
          shouldReduceMotion
            ? { duration: 0 }
            : { duration: 1.4, ease: "easeOut" }
        }
      >
        <Image
          src="/gallery/living-room-02.jpeg"
          alt="Contemporary living room interior designed by Ashwin Creations in Chhatrapati Sambhajinagar (Aurangabad)"
          fill
          priority
          quality={85}
          // The photo fills the height too, so tall screens need a wider file than their own width.
          sizes="max(100vw, 126vh)"
          className="object-cover object-[55%_50%] saturate-[1.02]"
        />
      </motion.div>

      <div className="absolute inset-0 z-[1] bg-gradient-to-r from-black/80 via-black/45 to-black/10" />
      <div className="absolute inset-0 z-[1] bg-gradient-to-t from-black/70 via-transparent to-black/15" />

      <div className="relative z-10 mx-auto w-full max-w-7xl px-6 pb-7 pt-32 sm:px-8 md:px-10 md:pb-9">
        {/* Not animated in: on slow phones the headline and buttons must show before scripts load. */}
        <div className="max-w-5xl">
          <h1 className="font-serif text-[clamp(3rem,7vw,7rem)] leading-[0.94] tracking-[-0.045em] text-white">
            <span className="mb-5 block font-sans text-sm font-medium leading-snug tracking-normal text-white/90 sm:text-base">
              Interior Designer &amp; Architect in Chhatrapati Sambhajinagar (Aurangabad)
            </span>
            Built around
            <span className="mt-1 block italic text-[var(--gold-light)]">
              the way you live.
            </span>
          </h1>

          <p className="mt-6 max-w-2xl text-base leading-relaxed text-white/90 sm:text-lg">
            Interiors, architecture and civil planning for homes and
            businesses, from the first plan to the finished site.
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-3 sm:gap-4">
            <a
              href="https://wa.me/919822990577?text=Hi%20Ashwin%20Creations,%20I%20am%20interested%20in%20your%20services.%20Can%20we%20discuss%20further?"
              className="group inline-flex min-h-12 items-center justify-center gap-3 rounded-sm bg-[var(--brand)] px-6 py-3 text-sm font-medium text-white shadow-[0_8px_24px_-12px_rgba(0,0,0,0.65)] transition-all duration-300 hover:-translate-y-0.5 hover:bg-[var(--brand-dark)]"
            >
              Chat on WhatsApp
              <ArrowUpRight
                size={17}
                aria-hidden="true"
                className="transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
              />
            </a>
            <button
              onClick={handleCallClick}
              data-lead="call_click"
              className="inline-flex min-h-12 items-center justify-center gap-3 rounded-sm border border-white/70 bg-black/15 px-6 py-3 text-sm font-medium text-white backdrop-blur-sm transition-all duration-300 hover:-translate-y-0.5 hover:bg-white hover:text-[#111111]"
            >
              <Phone size={16} aria-hidden="true" />
              Call Now
            </button>
          </div>
        </div>

        <div className="mt-10 border-t border-white/25 pt-4 md:mt-14">
          <SocialLinks />
        </div>
      </div>
    </section>
  );
}
