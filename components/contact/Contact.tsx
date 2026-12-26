"use client";

import { motion, useReducedMotion } from "framer-motion";
import { ArrowUpRight } from "lucide-react";
import { useState } from "react";

export default function Contact() {
  const shouldReduceMotion = useReducedMotion();
  const [form, setForm] = useState({
    name: "",
    phone: "",
    email: "",
    service: "",
    message: "",
  });
  const [submitted, setSubmitted] = useState(false);

  function handleChange(
    e: React.ChangeEvent<
      HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
    >
  ) {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const text = [
      `Hi Ashwin Creations, I'd like to make an enquiry.`,
      `*Name:* ${form.name}`,
      form.phone ? `*Phone:* ${form.phone}` : null,
      form.email ? `*Email:* ${form.email}` : null,
      form.service ? `*Service:* ${form.service}` : null,
      form.message ? `*Message:* ${form.message}` : null,
    ]
      .filter(Boolean)
      .join("\n");

    window.open(
      `https://wa.me/919822990577?text=${encodeURIComponent(text)}`,
      "_blank"
    );
    setSubmitted(true);
  }

  return (
    <section
      id="contact"
      className="w-full border-t border-[#e7e2da] bg-[#f7f5f1] px-4 py-16 sm:px-6 sm:py-20 md:px-10 md:py-24"
    >
      <div className="mx-auto max-w-7xl">
        <motion.div
          initial={shouldReduceMotion ? false : { opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          transition={{ duration: shouldReduceMotion ? 0 : 0.55, ease: "easeOut" }}
          viewport={{ once: true, amount: 0.15 }}
          className="mb-10 grid gap-5 border-b border-[#e3ded6] pb-8 sm:mb-12 sm:pb-10"
          style={{
            gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 25rem), 1fr))",
          }}
        >
          <h2 className="font-serif text-[clamp(2.5rem,5vw,4.5rem)] leading-[0.96] tracking-[-0.035em] text-[#171614]">
            Let&apos;s talk about
            <span className="block italic text-[var(--brand)]">
              your next space.
            </span>
          </h2>
          <p className="max-w-lg self-end text-sm leading-relaxed text-[#625f59] sm:text-base">
            Tell us what you have in mind. We&apos;ll help you find the right
            next step, from early plans to on-site execution.
          </p>
        </motion.div>

        <div
          className="grid items-start gap-8 sm:gap-10"
          style={{
            gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 23rem), 1fr))",
          }}
        >
          <motion.div
            initial={shouldReduceMotion ? false : { opacity: 0, x: -20 }}
            whileInView={{ opacity: 1, x: 0 }}
            transition={{ duration: shouldReduceMotion ? 0 : 0.5, ease: "easeOut" }}
            viewport={{ once: true, amount: 0.15 }}
          >
            <div className="mb-7 border-b border-[#e3ded6] pb-6">
              <p className="mb-2 text-xs font-medium text-[#77736c]">Phone</p>
              <a
                href="tel:+919822990577"
                className="text-lg tracking-wide text-[#171614] transition-colors hover:text-[var(--brand)] sm:text-xl"
              >
                +91 9822 990 577
              </a>
            </div>

            <div className="mb-7 border-b border-[#e3ded6] pb-6">
              <p className="mb-2 text-xs font-medium text-[#77736c]">
                Email
              </p>
              <a
                href="mailto:vikas@ashwincreations.com"
                className="break-all text-base tracking-wide text-[#171614] transition-colors hover:text-[var(--brand)] sm:text-lg"
              >
                vikas@ashwincreations.com
              </a>
            </div>

            <div className="mb-7">
              <p className="mb-2 text-xs font-medium text-[#77736c]">
                Visit us
              </p>
              <p className="text-sm leading-relaxed text-[#171614] sm:text-base">
                10, Ghole Complex, Near Mhaske Petrol Pump
                <br />
                Beed Bypass Road
                <br />
                Chhatrapati Sambhajinagar – 431010
                <br />
                Maharashtra, India
              </p>
            </div>

            <div className="flex flex-wrap gap-3">
              <a
                href="tel:+919822990577"
                className="group inline-flex min-h-11 items-center justify-center gap-2 border border-[#171614] px-5 py-2.5 text-sm text-[#171614] transition-all duration-200 hover:-translate-y-0.5 hover:border-[var(--brand)] hover:bg-[var(--brand)] hover:text-white hover:shadow-[0_8px_18px_-12px_rgba(23,22,20,0.5)] active:translate-y-0 active:scale-[0.99] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand)] motion-reduce:transform-none motion-reduce:transition-none"
              >
                Call now
                <ArrowUpRight
                  size={15}
                  aria-hidden="true"
                  className="transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 motion-reduce:transform-none motion-reduce:transition-none"
                />
              </a>
              <a
                href="https://wa.me/919822990577?text=Hi%20Ashwin%20Creations,%20I%20am%20interested%20in%20your%20services.%20Can%20we%20discuss%20further?"
                className="group inline-flex min-h-11 items-center justify-center gap-2 bg-[#171614] px-5 py-2.5 text-sm text-white transition-all duration-200 hover:-translate-y-0.5 hover:bg-[var(--brand)] hover:shadow-[0_8px_18px_-12px_rgba(23,22,20,0.5)] active:translate-y-0 active:scale-[0.99] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand)] motion-reduce:transform-none motion-reduce:transition-none"
              >
                Chat on WhatsApp
                <ArrowUpRight
                  size={15}
                  aria-hidden="true"
                  className="transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 motion-reduce:transform-none motion-reduce:transition-none"
                />
              </a>
            </div>
          </motion.div>

          <motion.div
            initial={shouldReduceMotion ? false : { opacity: 0, x: 20 }}
            whileInView={{ opacity: 1, x: 0 }}
            transition={{
              duration: shouldReduceMotion ? 0 : 0.5,
              delay: shouldReduceMotion ? 0 : 0.08,
              ease: "easeOut",
            }}
            viewport={{ once: true, amount: 0.15 }}
            className="w-full border border-[#e3ded6] bg-white p-6 sm:p-8 md:p-10"
          >
            <h3 className="mb-2 font-serif text-2xl text-[#171614] sm:text-3xl">
              Send us a message
            </h3>
            <p className="mb-7 text-sm leading-relaxed text-[#77736c]">
              Share a few details and we&apos;ll pick up the conversation on
              WhatsApp.
            </p>

            {submitted ? (
              <div className="flex flex-col items-center justify-center gap-4 py-12 text-center">
                <p className="text-sm font-medium text-[var(--brand)]">
                  Message sent
                </p>
                <p className="text-base text-[#171614]">
                  Your enquiry has been forwarded via WhatsApp.
                  <br />
                  We&apos;ll get back to you shortly.
                </p>
                <button
                  onClick={() => {
                    setSubmitted(false);
                    setForm({
                      name: "",
                      phone: "",
                      email: "",
                      service: "",
                      message: "",
                    });
                  }}
                  className="mt-2 text-sm text-[#77736c] underline underline-offset-4 transition-colors hover:text-[var(--brand)]"
                >
                  Send another
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="flex flex-col gap-5">
                <div className="flex flex-col gap-2">
                  <label htmlFor="contact-name" className="text-sm text-[#44413c]">
                    Name <span className="text-[var(--brand)]">*</span>
                  </label>
                  <input
                    id="contact-name"
                    type="text"
                    name="name"
                    required
                    value={form.name}
                    onChange={handleChange}
                    placeholder="Your full name"
                    className="min-h-12 w-full border border-[#e3ded6] bg-[#faf9f7] px-4 py-3 text-sm text-[#171614] placeholder:text-[#99948b] outline-none transition focus:border-[var(--brand)] focus:ring-2 focus:ring-[var(--brand)]/15"
                  />
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="flex flex-col gap-2">
                    <label htmlFor="contact-phone" className="text-sm text-[#44413c]">
                      Phone <span className="text-[var(--brand)]">*</span>
                    </label>
                    <input
                      id="contact-phone"
                      type="tel"
                      name="phone"
                      required
                      value={form.phone}
                      onChange={handleChange}
                      placeholder="+91 XXXXX XXXXX"
                      className="min-h-12 w-full border border-[#e3ded6] bg-[#faf9f7] px-4 py-3 text-sm text-[#171614] placeholder:text-[#99948b] outline-none transition focus:border-[var(--brand)] focus:ring-2 focus:ring-[var(--brand)]/15"
                    />
                  </div>
                  <div className="flex flex-col gap-2">
                    <label htmlFor="contact-email" className="text-sm text-[#44413c]">
                      Email
                    </label>
                    <input
                      id="contact-email"
                      type="email"
                      name="email"
                      value={form.email}
                      onChange={handleChange}
                      placeholder="your@email.com"
                      className="min-h-12 w-full border border-[#e3ded6] bg-[#faf9f7] px-4 py-3 text-sm text-[#171614] placeholder:text-[#99948b] outline-none transition focus:border-[var(--brand)] focus:ring-2 focus:ring-[var(--brand)]/15"
                    />
                  </div>
                </div>

                <div className="flex flex-col gap-2">
                  <label htmlFor="contact-service" className="text-sm text-[#44413c]">
                    Service interested in
                  </label>
                  <select
                    id="contact-service"
                    name="service"
                    value={form.service}
                    onChange={handleChange}
                    className="min-h-12 w-full cursor-pointer appearance-none border border-[#e3ded6] bg-[#faf9f7] px-4 py-3 text-sm text-[#171614] outline-none transition focus:border-[var(--brand)] focus:ring-2 focus:ring-[var(--brand)]/15"
                  >
                    <option value="">Select a service</option>
                    <option>Civil Planning</option>
                    <option>Architectural Design</option>
                    <option>Interior Design</option>
                    <option>Site Execution</option>
                    <option>Complete Project</option>
                  </select>
                </div>

                <div className="flex flex-col gap-2">
                  <label htmlFor="contact-message" className="text-sm text-[#44413c]">
                    Message
                  </label>
                  <textarea
                    id="contact-message"
                    name="message"
                    value={form.message}
                    onChange={handleChange}
                    rows={4}
                    placeholder="Tell us about your project or requirement…"
                    className="w-full resize-none border border-[#e3ded6] bg-[#faf9f7] px-4 py-3 text-sm text-[#171614] placeholder:text-[#99948b] outline-none transition focus:border-[var(--brand)] focus:ring-2 focus:ring-[var(--brand)]/15"
                  />
                </div>

                <button
                  type="submit"
                  className="group inline-flex min-h-12 w-full items-center justify-center gap-2 bg-[#171614] px-6 py-3 text-sm font-medium text-white transition-all duration-200 hover:-translate-y-0.5 hover:bg-[var(--brand)] hover:shadow-[0_8px_18px_-12px_rgba(23,22,20,0.5)] active:translate-y-0 active:scale-[0.99] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand)] motion-reduce:transform-none motion-reduce:transition-none"
                >
                  Send enquiry via WhatsApp
                  <ArrowUpRight
                    size={16}
                    aria-hidden="true"
                    className="transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 motion-reduce:transform-none motion-reduce:transition-none"
                  />
                </button>
                <p className="text-xs text-[#77736c]">
                  Your message will open in WhatsApp for a quick response.
                </p>
              </form>
            )}
          </motion.div>
        </div>
      </div>
    </section>
  );
}
