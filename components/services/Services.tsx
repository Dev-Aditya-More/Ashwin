"use client";

import { motion, useReducedMotion } from "framer-motion";
import { ArrowUpRight } from "lucide-react";
import Link from "next/link";
import { services } from "@/lib/services-data";

export default function Services() {
  const shouldReduceMotion = useReducedMotion();

  return (
    <section
      id="services"
      className="w-full border-t border-[#e7e2da] bg-[#f7f5f1] px-4 py-16 sm:px-6 sm:py-20 md:px-10 md:py-24"
    >
      <div className="mx-auto max-w-7xl">
        <motion.div
          initial={shouldReduceMotion ? false : { opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          transition={{ duration: shouldReduceMotion ? 0 : 0.55, ease: "easeOut" }}
          viewport={{ once: true }}
          className="mb-10 grid gap-5 border-b border-[#e3ded6] pb-8 sm:mb-12 sm:pb-10"
          style={{
            gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 25rem), 1fr))",
          }}
        >
          <h2 className="font-serif text-[clamp(2.5rem,5vw,4.5rem)] leading-[0.96] tracking-[-0.035em] text-[#171614]">
            From the first plan
            <span className="block italic text-[var(--gold-light)]">
              to the final finish.
            </span>
          </h2>
          <p className="max-w-lg self-end text-sm leading-relaxed text-[#625f59] sm:text-base">
            Interior design, architecture, civil planning, and glass and
            aluminium work for homes and businesses, managed on site by us.
          </p>
        </motion.div>

        <div
          className="grid gap-4"
          style={{
            gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 25rem), 1fr))",
          }}
        >
          {services.map((service, index) => (
            <motion.article
              key={service.slug}
              initial={shouldReduceMotion ? false : { opacity: 0, y: 18 }}
              whileInView={{ opacity: 1, y: 0 }}
              whileHover={shouldReduceMotion ? undefined : { y: -4 }}
              transition={{
                duration: shouldReduceMotion ? 0 : 0.4,
                delay: shouldReduceMotion ? 0 : (index % 3) * 0.06,
                ease: "easeOut",
              }}
              viewport={{ once: true, amount: 0.15 }}
              className="group flex min-h-64 flex-col justify-between border border-[#e3ded6] bg-white/70 p-6 transition-shadow duration-300 hover:shadow-[0_16px_36px_-24px_rgba(23,22,20,0.35)] sm:p-8"
            >
              <ArrowUpRight
                size={18}
                aria-hidden="true"
                className="text-[var(--brand)] transition-transform duration-300 group-hover:translate-x-1 group-hover:-translate-y-1"
              />

              <div className="my-8">
                <h3 className="font-serif text-2xl tracking-[-0.02em] text-[#171614] sm:text-3xl">
                  {service.title}
                </h3>
                <p className="mt-3 max-w-lg text-sm leading-relaxed text-[#625f59]">
                  {service.shortDescription}
                </p>
              </div>

              <Link
                href={`/services/${service.slug}`}
                className="inline-flex w-fit items-center gap-2 border-b border-[#b8afa3] pb-1 text-xs font-medium tracking-wide text-[#171614] transition-colors hover:border-[var(--brand)] hover:text-[var(--brand)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--brand)]"
              >
                Explore {service.title}
                <span aria-hidden="true">&rarr;</span>
              </Link>
            </motion.article>
          ))}
        </div>

        <div className="mt-10 flex justify-center sm:mt-12">
          <Link
            href="/services"
            className="group inline-flex items-center gap-3 border-b border-[#171614] pb-2 text-sm text-[#171614] transition-colors hover:border-[var(--brand)] hover:text-[var(--brand)]"
          >
            View all services
            <ArrowUpRight
              size={16}
              aria-hidden="true"
              className="transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
            />
          </Link>
        </div>
      </div>
    </section>
  );
}
