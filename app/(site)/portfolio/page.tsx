import Link from "next/link";
import Image from "next/image";
import Projects from "@/components/projects/Projects";
import { GALLERY_CATEGORIES, GALLERY_IMAGES } from "@/lib/gallery-data";
import { services } from "@/lib/services-data";
import type { Metadata } from "next";
import JsonLd from "@/components/seo/JsonLd";
import { SITE_URL, BUSINESS, BUSINESS_ID, OG_IMAGE } from "@/lib/seo";

export const metadata: Metadata = {
  title: "Interior & Architecture Projects in Sambhajinagar (Aurangabad)",
  description:
    "Photos of completed interior and architectural projects by Ashwin Creations in Chhatrapati Sambhajinagar (Aurangabad): homes, flats, offices and commercial spaces since 2016.",
  alternates: {
    canonical: `${SITE_URL}/portfolio`,
  },
  openGraph: {
    title: `Portfolio | ${BUSINESS.name}`,
    description:
      "Completed interior and architectural projects by Ashwin Creations in Chhatrapati Sambhajinagar (Aurangabad).",
    url: `${SITE_URL}/portfolio`,
    images: [OG_IMAGE],
  },
  robots: {
    index: true,
    follow: true,
  },
};

export default function PortfolioPage() {
  return (
    <main className="pt-28 md:pt-32 pb-16 px-4 sm:px-6 md:px-10">
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "BreadcrumbList",
          itemListElement: [
            { "@type": "ListItem", position: 1, name: "Home", item: SITE_URL },
            {
              "@type": "ListItem",
              position: 2,
              name: "Portfolio",
              item: `${SITE_URL}/portfolio`,
            },
          ],
        }}
      />
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "CollectionPage",
          name: `Portfolio | ${BUSINESS.name}`,
          description:
            "Interior and architectural projects by Ashwin Creations in Chhatrapati Sambhajinagar (Aurangabad).",
          url: `${SITE_URL}/portfolio`,
          about: { "@id": BUSINESS_ID, name: BUSINESS.name },
        }}
      />

      {/* Header */}
      <div className="max-w-7xl mx-auto mb-12 text-center">
        <h1 className="font-serif text-3xl sm:text-4xl md:text-5xl text-[#111]">
          Our Work
          <span className="block mt-2 text-lg sm:text-xl md:text-2xl text-[#666]">
            Interiors in Chhatrapati Sambhajinagar (Aurangabad)
          </span>
        </h1>
        <p className="mt-4 text-sm sm:text-base text-[#555] max-w-xl mx-auto">
          {GALLERY_IMAGES.length}{" "}photos of our interior work, sorted by room.
          Pick a category below to see just what you&apos;re planning.
        </p>
        <span className="block w-12 h-[2px] bg-[var(--gold)] mx-auto mt-5"></span>
      </div>

      {/* Browse by room — one card per category page */}
      <div className="max-w-7xl mx-auto mb-4">
        <h2 className="font-serif text-xl sm:text-2xl text-[#111] mb-5">Browse by room</h2>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-5">
          {GALLERY_CATEGORIES.map((c, i) => {
            const imgs = GALLERY_IMAGES.filter((img) => img.category === c.slug);
            return (
              <Link
                key={c.slug}
                href={`/portfolio/${c.slug}`}
                className={`group relative block overflow-hidden rounded-lg sm:rounded-xl card-lift ${
                  // Seven rooms: a double-width first card fills the last gap in both layouts.
                  i === 0 ? "col-span-2 aspect-[8/3] md:aspect-auto" : "aspect-[4/3]"
                }`}
              >
                <Image
                  src={imgs[0].src}
                  alt={c.photoAlt}
                  fill
                  sizes={i === 0 ? "(max-width: 767px) 100vw, 50vw" : "(max-width: 767px) 50vw, 25vw"}
                  className="object-cover transition-transform duration-500 group-hover:scale-105"
                />
                <span className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent" />
                <span className="absolute left-3 right-3 bottom-3 text-white">
                  <span className="block font-serif text-base sm:text-lg leading-tight">{c.label}</span>
                  <span className="block text-[11px] sm:text-xs text-white/75">{imgs.length}{" "}photos &rarr;</span>
                </span>
              </Link>
            );
          })}
        </div>
      </div>

      {/* All photos */}
      <div className="-mx-4 sm:-mx-6 md:-mx-10">
        <Projects isFullPage />
      </div>

      {/* Cross-links */}
      <div className="max-w-7xl mx-auto mt-16 text-center">
        <p className="text-sm text-[#555555] mb-4">
          Curious how a project like this comes together?
        </p>
        <div className="flex flex-wrap justify-center gap-x-4 gap-y-2">
          {services.map((service) => (
            <Link
              key={service.slug}
              href={`/services/${service.slug}`}
              className="text-xs sm:text-sm text-[var(--brand)] underline underline-offset-4"
            >
              {service.title}
            </Link>
          ))}
        </div>
        <Link
          href="/#contact"
          className="inline-block mt-6 text-xs sm:text-sm px-6 py-3 bg-[#111111] text-white hover:bg-[var(--brand)] transition"
        >
          Start Your Project
        </Link>
      </div>
    </main>
  );
}