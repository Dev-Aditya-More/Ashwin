import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import Projects from "@/components/projects/Projects";
import JsonLd from "@/components/seo/JsonLd";
import { GALLERY_CATEGORIES, GALLERY_IMAGES, getGalleryCategory } from "@/lib/gallery-data";
import { getServiceBySlug } from "@/lib/services-data";
import { SITE_URL, BUSINESS, BUSINESS_ID } from "@/lib/seo";

type Params = { params: Promise<{ category: string }> };

const imagesOf = (slug: string) => GALLERY_IMAGES.filter((img) => img.category === slug);

export function generateStaticParams() {
  return GALLERY_CATEGORIES.map((c) => ({ category: c.slug }));
}

// Only the categories above exist; anything else is a 404 rather than an on-demand render.
export const dynamicParams = false;

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { category } = await params;
  const c = getGalleryCategory(category);
  if (!c) return {};

  const url = `${SITE_URL}/portfolio/${c.slug}`;
  const images = imagesOf(c.slug);
  const description = `${images.length} photos of ${c.metaDescription}`;
  const cover = images[0];

  return {
    title: c.seoTitle,
    description,
    alternates: { canonical: url },
    openGraph: {
      title: `${c.heading} | ${BUSINESS.name}`,
      description,
      url,
      images: cover
        ? [{ url: cover.src, width: cover.width, height: cover.height, alt: c.photoAlt }]
        : undefined,
    },
    robots: { index: true, follow: true },
  };
}

export default async function PortfolioCategoryPage({ params }: Params) {
  const { category } = await params;
  const c = getGalleryCategory(category);
  if (!c) notFound();

  const url = `${SITE_URL}/portfolio/${c.slug}`;
  const images = imagesOf(c.slug);
  const services = c.services.map(getServiceBySlug).filter((s) => s !== undefined);
  const others = GALLERY_CATEGORIES.filter((o) => o.slug !== c.slug);
  const waText = encodeURIComponent(
    `Hi Ashwin Creations, I saw your ${c.label.toLowerCase()} work on the website and would like something similar. Can we discuss?`
  );

  return (
    <main className="pt-28 md:pt-32 pb-16">
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "BreadcrumbList",
          itemListElement: [
            { "@type": "ListItem", position: 1, name: "Home", item: SITE_URL },
            { "@type": "ListItem", position: 2, name: "Portfolio", item: `${SITE_URL}/portfolio` },
            { "@type": "ListItem", position: 3, name: c.label, item: url },
          ],
        }}
      />
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "ImageGallery",
          name: `${c.heading} in Chhatrapati Sambhajinagar`,
          description: `${images.length} photos of ${c.metaDescription}`,
          url,
          about: { "@id": BUSINESS_ID, name: BUSINESS.name },
          image: images.map((img, i) => ({
            "@type": "ImageObject",
            contentUrl: `${SITE_URL}${img.src}`,
            width: img.width,
            height: img.height,
            caption: `${c.photoAlt} (photo ${i + 1})`,
          })),
        }}
      />

      {/* Header + intro */}
      <div className="max-w-3xl mx-auto px-4 sm:px-6 md:px-10">
        <nav className="text-xs text-[#888888] mb-8">
          <Link href="/" className="hover:text-[var(--brand)]">Home</Link> /{" "}
          <Link href="/portfolio" className="hover:text-[var(--brand)]">Portfolio</Link> /{" "}
          <span className="text-[#111111]">{c.label}</span>
        </nav>

        <h1 className="font-serif text-3xl sm:text-4xl md:text-5xl text-[#111111]">
          {c.heading}
          <span className="block mt-2 text-lg sm:text-xl md:text-2xl text-[#666]">
            in Chhatrapati Sambhajinagar (Aurangabad)
          </span>
        </h1>
        <span className="block w-12 h-[2px] bg-[var(--gold)] mt-5 mb-6"></span>

        <div className="space-y-4">
          {c.intro.map((p, i) => (
            <p key={i} className="text-sm sm:text-base text-[#555555] leading-relaxed">
              {p}
            </p>
          ))}
        </div>
      </div>

      {/* Photos (with links to the other categories) */}
      <Projects key={c.slug} isFullPage category={c.slug} />

      <div className="max-w-3xl mx-auto px-4 sm:px-6 md:px-10">
        {/* What we build */}
        <div className="mt-4">
          <h2 className="font-serif text-xl sm:text-2xl text-[#111111] mb-4">What we build</h2>
          <ul className="space-y-3">
            {c.highlights.map((h) => (
              <li key={h} className="flex gap-3 text-sm text-[#555555]">
                <span className="w-1.5 h-1.5 mt-2 rounded-full bg-[var(--brand)] shrink-0" />
                {h}
              </li>
            ))}
          </ul>
        </div>

        {/* CTA */}
        <div className="mt-12 border border-[var(--brand)] p-6 md:p-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <p className="text-sm sm:text-base text-[#111111]">
            Want {c.label.toLowerCase()} like these in your home?
          </p>
          <div className="flex gap-3 shrink-0">
            <a
              href="tel:+919822990577"
              className="text-xs sm:text-sm px-5 py-2.5 border border-[#111111] hover:bg-[#111111] hover:text-white transition text-center"
            >
              Call Now
            </a>
            <a
              href={`https://wa.me/919822990577?text=${waText}`}
              className="text-xs sm:text-sm px-5 py-2.5 bg-[#111111] text-white hover:bg-[var(--brand)] transition text-center"
            >
              WhatsApp
            </a>
          </div>
        </div>

        {/* Related service pages */}
        {services.length > 0 && (
          <div className="mt-12">
            <h2 className="font-serif text-xl sm:text-2xl text-[#111111] mb-4">How we work on this</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {services.map((s) => (
                <Link
                  key={s.slug}
                  href={`/services/${s.slug}`}
                  className="text-sm text-[#555555] hover:text-[var(--brand)] border-b border-[var(--border)] py-3 transition-colors"
                >
                  {s.title}{" "}&rarr;
                </Link>
              ))}
            </div>
          </div>
        )}

        {/* Other categories */}
        <div className="mt-12">
          <h2 className="font-serif text-xl sm:text-2xl text-[#111111] mb-4">More of our work</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {others.map((o) => (
              <Link
                key={o.slug}
                href={`/portfolio/${o.slug}`}
                className="text-sm text-[#555555] hover:text-[var(--brand)] border-b border-[var(--border)] py-3 transition-colors"
              >
                {o.heading}{" "}&rarr;
              </Link>
            ))}
          </div>
        </div>
      </div>
    </main>
  );
}
