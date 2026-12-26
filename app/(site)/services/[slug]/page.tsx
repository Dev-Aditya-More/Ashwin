import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { services, getServiceBySlug } from "@/lib/services-data";
import JsonLd from "@/components/seo/JsonLd";
import { GALLERY_CATEGORIES } from "@/lib/gallery-data";
import {
  SITE_URL,
  BUSINESS,
  BUSINESS_ID,
  OG_IMAGE,
  AREA_SERVED,
} from "@/lib/seo";

export function generateStaticParams() {
  return services.map((s) => ({ slug: s.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const service = getServiceBySlug(slug);
  if (!service) return {};

  const url = `${SITE_URL}/services/${service.slug}`;

  return {
    title: service.seoTitle,
    description: service.metaDescription,
    keywords: service.keywords,
    alternates: {
      canonical: url,
    },
    openGraph: {
      title: `${service.seoTitle} | ${BUSINESS.name}`,
      description: service.metaDescription,
      url,
      images: [OG_IMAGE],
    },
    robots: {
      index: true,
      follow: true,
    },
  };
}

export default async function ServiceDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const service = getServiceBySlug(slug);
  if (!service) notFound();

  const url = `${SITE_URL}/services/${service.slug}`;
  const otherServices = services.filter((s) => s.slug !== service.slug);
  const workExamples = GALLERY_CATEGORIES.filter((c) => c.services.includes(service.slug));

  return (
    <main className="pt-24 pb-16 px-4 sm:px-6 md:px-10">
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "Service",
          name: service.title,
          serviceType: service.title,
          description: service.metaDescription,
          provider: { "@id": BUSINESS_ID, name: BUSINESS.name },
          areaServed: AREA_SERVED,
          url,
        }}
      />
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
            { "@type": "ListItem", position: 3, name: service.title, item: url },
          ],
        }}
      />

      <div className="max-w-3xl mx-auto">
        {/* Breadcrumb */}
        <nav className="text-xs text-[#888888] mb-8">
          <Link href="/" className="hover:text-[var(--brand)]">
            Home
          </Link>{" "}
          /{" "}
          <Link href="/services" className="hover:text-[var(--brand)]">
            Services
          </Link>{" "}
          / <span className="text-[#111111]">{service.title}</span>
        </nav>

        {/* Header */}
        <h1 className="font-serif text-3xl sm:text-4xl md:text-5xl text-[#111111]">
          {service.title}
          <span className="block mt-2 text-lg sm:text-xl md:text-2xl text-[#666]">
            in Chhatrapati Sambhajinagar (Aurangabad)
          </span>
        </h1>
        <span className="block w-12 h-[2px] bg-[var(--gold)] mt-5 mb-8"></span>

        {/* Intro */}
        <div className="space-y-4">
          {service.intro.map((paragraph, i) => (
            <p
              key={i}
              className="text-sm sm:text-base text-[#555555] leading-relaxed"
            >
              {paragraph}
            </p>
          ))}
        </div>

        {/* What's included */}
        <div className="mt-10">
          <h2 className="font-serif text-xl sm:text-2xl text-[#111111] mb-4">
            What&apos;s Included
          </h2>
          <ul className="space-y-3">
            {service.included.map((point, i) => (
              <li key={i} className="flex gap-3 text-sm text-[#555555]">
                <span className="w-1.5 h-1.5 mt-2 rounded-full bg-[var(--brand)] shrink-0" />
                {point}
              </li>
            ))}
          </ul>
        </div>

        {/* Common questions */}
        {service.faq && (
          <div className="mt-12">
            <h2 className="font-serif text-xl sm:text-2xl text-[#111111] mb-4">
              Common Questions
            </h2>
            <div className="space-y-6">
              {service.faq.map((f) => (
                <div key={f.q}>
                  <h3 className="text-sm sm:text-base font-medium text-[#111111]">{f.q}</h3>
                  <p className="mt-2 text-sm text-[#555555] leading-relaxed">{f.a}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* CTA */}
        <div className="mt-12 border border-[var(--brand)] p-6 md:p-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <p className="text-sm sm:text-base text-[#111111]">
            Interested in {service.title.toLowerCase()} for your project?
          </p>
          <div className="flex gap-3 shrink-0">
            <a
              href="tel:+919822990577"
              className="text-xs sm:text-sm px-5 py-2.5 border border-[#111111] hover:bg-[#111111] hover:text-white transition text-center"
            >
              Call Now
            </a>
            <a
              href={`https://wa.me/919822990577?text=${encodeURIComponent(
                `Hi Ashwin Creations, I'm interested in your ${service.title} service. Can we discuss further?`
              )}`}
              className="text-xs sm:text-sm px-5 py-2.5 bg-[#111111] text-white hover:bg-[var(--brand)] transition text-center"
            >
              WhatsApp
            </a>
          </div>
        </div>

        {/* Photos of this kind of work */}
        {workExamples.length > 0 && (
          <div className="mt-16">
            <h2 className="font-serif text-xl sm:text-2xl text-[#111111] mb-4">
              See Our Work
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {workExamples.map((c) => (
                <Link
                  key={c.slug}
                  href={`/portfolio/${c.slug}`}
                  className="text-sm text-[#555555] hover:text-[var(--brand)] border-b border-[var(--border)] py-3 transition-colors"
                >
                  {c.heading} &rarr;
                </Link>
              ))}
            </div>
          </div>
        )}

        {/* Related services */}
        <div className="mt-16">
          <h2 className="font-serif text-xl sm:text-2xl text-[#111111] mb-4">
            Other Services
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {otherServices.map((s) => (
              <Link
                key={s.slug}
                href={`/services/${s.slug}`}
                className="text-sm text-[#555555] hover:text-[var(--brand)] border-b border-[var(--border)] py-3 transition-colors"
              >
                {s.title} &rarr;
              </Link>
            ))}
          </div>
        </div>

        <div className="mt-10 text-center space-y-3">
          <Link href="/blog" className="block text-sm text-[var(--brand)] underline underline-offset-4">
            Read our interior design guides &rarr;
          </Link>
          <Link
            href="/portfolio"
            className="text-sm text-[var(--brand)] underline underline-offset-4"
          >
            See examples of our work in the portfolio &rarr;
          </Link>
        </div>
      </div>
    </main>
  );
}
