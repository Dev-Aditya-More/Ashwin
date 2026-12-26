"use client";

import { motion, useReducedMotion } from "framer-motion";
import Image from "next/image";

export default function About() {
  const shouldReduceMotion = useReducedMotion();
  const points = [
    {
      title: "Design Expertise",
      desc: "Strong focus on planning, aesthetics, and spatial balance.",
    },
    {
      title: "Quality Execution",
      desc: "Clean finishes and reliable on-site workmanship.",
    },
    {
      title: "On-Time Delivery",
      desc: "Structured workflow ensuring timely completion.",
    },
  ];

  return (
    <section
      id="about"
      className="w-full border-t border-[#e7e2da] bg-[#f7f5f1] px-4 py-16 sm:px-6 sm:py-20 md:px-10 md:py-24"
    >
      <div
        className="mx-auto grid max-w-7xl items-center gap-10"
        style={{
          gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 27rem), 1fr))",
        }}
      >
        <motion.div
          initial={shouldReduceMotion ? false : { opacity: 0, x: -24 }}
          whileInView={{ opacity: 1, x: 0 }}
          transition={{ duration: shouldReduceMotion ? 0 : 0.55, ease: "easeOut" }}
          viewport={{ once: true, amount: 0.15 }}
          className="relative group"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -left-3 -top-3 bottom-3 right-3 border border-[var(--brand)] sm:-left-5 sm:-top-5 sm:bottom-5 sm:right-5"
          />
          <div className="relative aspect-[4/3] overflow-hidden rounded-sm shadow-[0_24px_54px_-28px_rgba(23,22,20,0.42)]">
            <Image
              src="/gallery/living-room-03.jpeg"
              alt="Living room interior with a textured feature wall designed by Ashwin Creations"
              fill
              sizes="(max-width: 768px) 100vw, 50vw"
              className="object-cover transition-transform duration-700 group-hover:scale-[1.03]"
            />
          </div>
        </motion.div>

        <motion.div
          initial={shouldReduceMotion ? false : { opacity: 0, x: 24 }}
          whileInView={{ opacity: 1, x: 0 }}
          transition={{
            duration: shouldReduceMotion ? 0 : 0.55,
            delay: shouldReduceMotion ? 0 : 0.08,
            ease: "easeOut",
          }}
          viewport={{ once: true, amount: 0.15 }}
        >
          <h2 className="font-serif text-[clamp(2.5rem,5vw,4.5rem)] leading-[0.98] tracking-[-0.035em] text-[#171614]">
            Crafting spaces
            <span className="block italic text-[var(--brand)]">
              with purpose.
            </span>
          </h2>
          <div
            aria-hidden="true"
            className="my-6 h-px w-10 bg-[var(--gold)]"
          />

          <p className="mb-4 max-w-xl text-sm leading-relaxed text-[#625f59] sm:text-base">
            Established in 2016, Ashwin Creations provides civil,
            architectural, landscape, and interior design services in
            Chhatrapati Sambhajinagar, Maharashtra, delivering thoughtful
            solutions for residential and commercial spaces.
          </p>

          <p className="mb-8 max-w-xl text-sm leading-relaxed text-[#625f59] sm:text-base">
            From concept to execution, every project is handled with attention
            to detail, ensuring quality, precision, and a seamless experience.
          </p>

          <motion.div
            initial={shouldReduceMotion ? false : { opacity: 0, y: 12 }}
            whileInView={{ opacity: 1, y: 0 }}
            transition={{ duration: shouldReduceMotion ? 0 : 0.45, ease: "easeOut" }}
            viewport={{ once: true, amount: 0.15 }}
            className="grid gap-x-6 gap-y-5 border-t border-[#e3ded6] pt-6"
            style={{
              gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 13rem), 1fr))",
            }}
          >
            {points.map((point) => (
              <div key={point.title} className="flex gap-3">
                <span
                  aria-hidden="true"
                  className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--brand)]"
                />
                <div>
                  <p className="text-sm font-medium text-[#171614]">
                    {point.title}
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-[#77736c]">
                    {point.desc}
                  </p>
                </div>
              </div>
            ))}
          </motion.div>
        </motion.div>
      </div>
    </section>
  );
}
