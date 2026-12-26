import Link from "next/link";
import Image from "next/image";
import type { Metadata } from "next";
import JsonLd from "@/components/seo/JsonLd";
import { SITE_URL, BUSINESS, OG_IMAGE } from "@/lib/seo";
import { posts, photoSrc, readMinutes } from "@/lib/blog-data";

export const metadata: Metadata = {
  title: "Interior Design Ideas & Guides for Sambhajinagar Homes",
  description:
    "Bedroom and pooja unit ideas from real homes, plus straight guides on interior cost, materials and hiring a designer in Chhatrapati Sambhajinagar (Aurangabad).",
  alternates: { canonical: `${SITE_URL}/blog` },
  openGraph: {
    title: `Interior Design Guides | ${BUSINESS.name}`,
    description: "Practical interior design guides for homes and offices in Sambhajinagar (Aurangabad).",
    url: `${SITE_URL}/blog`,
    images: [OG_IMAGE],
  },
  robots: { index: true, follow: true },
};

export default function BlogPage() {
  const [featured, ...rest] = posts;
  return (
    <main className="pt-28 md:pt-32 pb-16 px-4 sm:px-6 md:px-10">
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "BreadcrumbList",
          itemListElement: [
            { "@type": "ListItem", position: 1, name: "Home", item: SITE_URL },
            { "@type": "ListItem", position: 2, name: "Blog", item: `${SITE_URL}/blog` },
          ],
        }}
      />
      <div className="max-w-6xl mx-auto">
        <h1 className="font-serif text-3xl sm:text-4xl md:text-5xl text-[#111111]">Ideas, Guides &amp; Real Homes</h1>
        <span className="block w-12 h-[2px] bg-[var(--gold)] mt-5 mb-5"></span>
        <p className="text-sm sm:text-base text-[#555555] leading-relaxed mb-10 max-w-2xl">
          Design ideas from homes we&apos;ve built in Chhatrapati Sambhajinagar, and straight answers on budgets,
          materials and hiring, from people who are on site every day.
        </p>

        {/* Featured (newest) post */}
        <Link href={`/blog/${featured.slug}`} className="group grid md:grid-cols-2 gap-6 md:gap-10 items-center mb-14">
          <div className="relative aspect-[4/3] overflow-hidden rounded-2xl card-lift">
            <Image
              src={photoSrc(featured.cover.photo)}
              alt={featured.cover.caption}
              fill
              priority
              sizes="(max-width: 768px) 100vw, 50vw"
              className="object-cover transition-transform duration-500 group-hover:scale-105"
            />
          </div>
          <div>
            <p className="text-xs text-[#888]">
              <span className="rounded-full bg-[rgba(129,60,149,0.1)] text-[var(--brand)] px-3 py-1 font-medium mr-2">{featured.tag}</span>
              {readMinutes(featured)} min read
            </p>
            <h2 className="font-serif text-2xl sm:text-3xl leading-tight text-[#111111] mt-4 group-hover:text-[var(--brand)] transition-colors">
              {featured.title}
            </h2>
            <p className="text-sm sm:text-base text-[#555555] leading-relaxed mt-3">{featured.description}</p>
            <span className="text-sm text-[var(--brand)] underline underline-offset-4 mt-4 inline-block">Read the guide &rarr;</span>
          </div>
        </Link>

        {/* The rest */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-10">
          {rest.map((p) => (
            <article key={p.slug}>
              <Link href={`/blog/${p.slug}`} className="group block">
                <div className="relative aspect-[4/3] overflow-hidden rounded-xl card-lift">
                  <Image
                    src={photoSrc(p.cover.photo)}
                    alt={p.cover.caption}
                    fill
                    sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                    className="object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                </div>
                <p className="mt-4 text-xs text-[#888]">
                  <span className="text-[var(--brand)] font-medium">{p.tag}</span> · {readMinutes(p)} min read
                </p>
                <h2 className="font-serif text-xl leading-snug text-[#111111] mt-1 group-hover:text-[var(--brand)] transition-colors">
                  {p.title}
                </h2>
                <p className="text-sm text-[#555555] leading-relaxed mt-2 line-clamp-3">{p.description}</p>
              </Link>
            </article>
          ))}
        </div>
      </div>
    </main>
  );
}
