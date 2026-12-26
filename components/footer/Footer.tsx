import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { Logo } from "@/components/brand/Logo";
import { services } from "@/lib/services-data";

const linkClass =
  "group inline-flex items-center gap-1 text-sm text-white/65 transition-colors duration-200 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--gold-light)]";

export default function Footer() {
  return (
    <footer className="w-full border-t border-white/10 bg-[#151412] px-4 py-12 text-white sm:px-6 sm:py-14 md:px-10 md:py-16">
      <div className="mx-auto max-w-7xl">
        <div className="flex flex-col gap-4 border-b border-white/10 pb-8 sm:flex-row sm:items-center sm:justify-between sm:gap-10">
          <Link href="/" aria-label="Ashwin Creations home" className="w-fit shrink-0">
            <Logo variant="light" className="h-20 w-auto sm:h-24" />
          </Link>
          <p className="max-w-lg text-sm leading-relaxed text-white/60">
            Civil, architectural, landscape and interior design for homes and
            businesses in Chhatrapati Sambhajinagar (Aurangabad).
          </p>
        </div>

        <div
          className="grid grid-cols-2 gap-x-8 gap-y-10 pt-8 md:grid-cols-[1fr_1.4fr_1.6fr]"
        >
          <nav aria-label="Explore">
            <h2 className="mb-4 text-xs font-medium tracking-[0.16em] text-[var(--gold-light)]">
              Explore
            </h2>
            <ul className="space-y-3">
              <li><Link href="/" className={linkClass}>Home</Link></li>
              <li><Link href="/portfolio" className={linkClass}>Portfolio</Link></li>
              <li><Link href="/services" className={linkClass}>Services</Link></li>
              <li><Link href="/blog" className={linkClass}>Journal</Link></li>
              <li><Link href="/#about" className={linkClass}>About</Link></li>
              <li><Link href="/#contact" className={linkClass}>Contact</Link></li>
            </ul>
          </nav>

          <nav aria-label="Services">
            <h2 className="mb-4 text-xs font-medium tracking-[0.16em] text-[var(--gold-light)]">
              Services
            </h2>
            <ul className="space-y-3">
              {services.map((service) => (
                <li key={service.slug}>
                  <Link href={`/services/${service.slug}`} className={linkClass}>
                    {service.title}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <address className="col-span-2 not-italic md:col-span-1">
            <h2 className="mb-4 text-xs font-medium tracking-[0.16em] text-[var(--gold-light)]">
              Get in touch
            </h2>
            <ul className="space-y-3">
              <li>
                <a href="tel:+919822990577" className={linkClass}>
                  +91 9822 990 577
                  <ArrowUpRight size={14} aria-hidden="true" />
                </a>
              </li>
              <li>
                <a href="mailto:vikas@ashwincreations.com" className={linkClass}>
                  vikas@ashwincreations.com
                  <ArrowUpRight size={14} aria-hidden="true" />
                </a>
              </li>
              <li className="max-w-xs pt-1 text-sm leading-relaxed text-white/55">
                10, Ghole Complex, Near Mhaske Petrol Pump, Beed Bypass Road,
                Chhatrapati Sambhajinagar – 431010, Maharashtra, India
              </li>
            </ul>
          </address>
        </div>
      </div>

      <div className="mx-auto mt-12 flex max-w-7xl flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-5">
        <p className="text-xs text-white/50">
          &copy; {new Date().getFullYear()} Ashwin Creations. All rights
          reserved.
        </p>
        <Link
          href="/#home"
          className="text-xs text-white/50 transition-colors hover:text-[var(--gold-light)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--gold-light)]"
        >
          Back to top ↑
        </Link>
      </div>
    </footer>
  );
}
