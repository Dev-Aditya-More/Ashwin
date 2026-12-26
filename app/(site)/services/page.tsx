import Link from "next/link";
import type { Metadata } from "next";
import JsonLd from "@/components/seo/JsonLd";
import { SITE_URL, BUSINESS, OG_IMAGE } from "@/lib/seo";
import { services } from "@/lib/services-data";

export const metadata: Metadata = {
  title: "Interior, Architecture & Glass Work in Sambhajinagar (Aurangabad)",
  description:
    "Interior design, architecture, civil planning, aluminium windows, glass railings and partitions in Chhatrapati Sambhajinagar (Aurangabad), all from Ashwin Creations.",
  alternates: {
    canonical: `${SITE_URL}/services`,
  },
  openGraph: {
    title: `Services in Sambhajinagar (Aurangabad) | ${BUSINESS.name}`,
    description:
      "Interior design, architecture, civil planning and site execution in Chhatrapati Sambhajinagar (Aurangabad).",
    url: `${SITE_URL}/services`,
    images: [OG_IMAGE],
  },
  robots: {
    index: true,
    follow: true,
  },
};

export default function ServicesPage() {
  return (
    <main className="pt-24 pb-16 px-4 sm:px-6 md:px-10">
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "BreadcrumbList",
          itemListElement: [
            { "@type": "ListItem", position: 1, name: "Home", item: SITE_URL },
            {
              "@type": "ListItem",
              position: 2,
              name: "Services",
              item: `${SITE_URL}/services`,
            },
          ],
        }}
      />
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "ItemList",
          itemListElement: services.map((s, i) => ({
            "@type": "ListItem",
            position: i + 1,
            url: `${SITE_URL}/services/${s.slug}`,
            name: s.title,
          })),
        }}
      />

      {/* Header */}
      <div className="max-w-7xl mx-auto mb-12 text-center">
        <h1 className="font-serif text-3xl sm:text-4xl md:text-5xl text-[#111]">
          Our Services
          <span className="block mt-2 text-lg sm:text-xl md:text-2xl text-[#666]">
            in Chhatrapati Sambhajinagar (Aurangabad)
          </span>
        </h1>
        <p className="mt-4 text-sm sm:text-base text-[#555] max-w-xl mx-auto">
          Interior design, architecture, civil planning, and glass and
          aluminium work for homes, offices and shops.
        </p>
        <span className="block w-12 h-[2px] bg-[var(--gold)] mx-auto mt-5"></span>
      </div>

      {/* Services grid */}
      <div className="max-w-7xl mx-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 md:gap-8">
        {services.map((service) => (
          <Link
            key={service.slug}
            href={`/services/${service.slug}`}
            className="group block border border-[var(--border)] p-6 md:p-8 hover:border-[var(--brand)] transition-colors"
          >
            <h2 className="font-serif text-xl md:text-2xl text-[#111111] group-hover:text-[var(--brand)] transition-colors">
              {service.title}
            </h2>
            <p className="mt-3 text-sm text-[#555555] leading-relaxed">
              {service.shortDescription}
            </p>
            <span className="mt-4 inline-block text-xs tracking-widest uppercase text-[var(--brand)]">
              Learn more &rarr;
            </span>
          </Link>
        ))}
      </div>

      {/* Cross-links */}
      <div className="max-w-7xl mx-auto mt-16 text-center">
        <p className="text-sm text-[#555555]">
          Want to see this work in practice?{" "}
          <Link
            href="/portfolio"
            className="text-[var(--brand)] underline underline-offset-4"
          >
            View our portfolio
          </Link>{" "}
          or{" "}
          <Link
            href="/#contact"
            className="text-[var(--brand)] underline underline-offset-4"
          >
            get in touch
          </Link>
          .
        </p>
      </div>
    </main>
  );
}
