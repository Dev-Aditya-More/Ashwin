import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import JsonLd from "@/components/seo/JsonLd";
import { SITE_URL, BUSINESS, BUSINESS_ID } from "@/lib/seo";
import { posts, getPost, photoSrc, readMinutes, type BlogPhoto } from "@/lib/blog-data";
import { GALLERY_IMAGES } from "@/lib/gallery-data";
import { SaveButton } from "@/components/saved/SaveButton";

const size = (photo: string) => {
  const img = GALLERY_IMAGES.find((g) => g.src === photoSrc(photo));
  return { width: img?.width ?? 1280, height: img?.height ?? 960 };
};

const fmt = (d: string) =>
  new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" });

export function generateStaticParams() {
  return posts.map((p) => ({ slug: p.slug }));
}

export const dynamicParams = false;

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const post = getPost(slug);
  if (!post) return {};
  const url = `${SITE_URL}/blog/${post.slug}`;
  const cover = { url: photoSrc(post.cover.photo), ...size(post.cover.photo), alt: post.cover.caption };
  return {
    title: post.title,
    description: post.description,
    alternates: { canonical: url },
    openGraph: {
      title: post.title,
      description: post.description,
      url,
      type: "article",
      publishedTime: post.date,
      modifiedTime: post.updated ?? post.date,
      images: [cover],
    },
    robots: { index: true, follow: true },
  };
}

/** A photo with its caption; tapping it opens the full image. */
function Figure({ p, sizes, priority = false, grid = false }: { p: BlogPhoto; sizes: string; priority?: boolean; /** Same shape for every photo in a grid, so rows line up. */ grid?: boolean }) {
  const { width, height } = size(p.photo);
  return (
    <figure className="relative">
      <a href={photoSrc(p.photo)} target="_blank" rel="noopener" className="block overflow-hidden rounded-xl card-lift">
        <Image
          src={photoSrc(p.photo)}
          alt={p.caption}
          width={width}
          height={height}
          sizes={sizes}
          priority={priority}
          className={`w-full object-cover transition-transform duration-500 hover:scale-[1.02] ${grid ? "aspect-square" : "h-auto max-h-[560px]"}`}
        />
      </a>
      <SaveButton src={photoSrc(p.photo)} className="absolute top-3 right-3" />
      <figcaption className="mt-2 text-xs sm:text-sm text-[#777] italic">{p.caption}</figcaption>
    </figure>
  );
}

export default async function BlogPostPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const post = getPost(slug);
  if (!post) notFound();
  const url = `${SITE_URL}/blog/${post.slug}`;
  const more = posts.filter((p) => p.slug !== post.slug).slice(0, 3);
  const minutes = readMinutes(post);
  const photos = [post.cover, ...post.sections.flatMap((s) => [...(s.image ? [s.image] : []), ...(s.gallery ?? [])])];

  return (
    <main className="pt-28 md:pt-32 pb-16 px-4 sm:px-6 md:px-10">
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "Article",
          headline: post.title,
          description: post.description,
          image: [...new Set(photos.map((p) => `${SITE_URL}${photoSrc(p.photo)}`))],
          datePublished: post.date,
          dateModified: post.updated ?? post.date,
          mainEntityOfPage: url,
          author: { "@id": BUSINESS_ID, name: BUSINESS.name },
          publisher: { "@id": BUSINESS_ID, name: BUSINESS.name },
        }}
      />
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "BreadcrumbList",
          itemListElement: [
            { "@type": "ListItem", position: 1, name: "Home", item: SITE_URL },
            { "@type": "ListItem", position: 2, name: "Blog", item: `${SITE_URL}/blog` },
            { "@type": "ListItem", position: 3, name: post.title, item: url },
          ],
        }}
      />
      {post.faq && (
        <JsonLd
          data={{
            "@context": "https://schema.org",
            "@type": "FAQPage",
            mainEntity: post.faq.map((f) => ({
              "@type": "Question",
              name: f.q,
              acceptedAnswer: { "@type": "Answer", text: f.a },
            })),
          }}
        />
      )}

      <article className="max-w-3xl mx-auto">
        <nav className="text-xs text-[#888888] mb-6">
          <Link href="/" className="hover:text-[var(--brand)]">Home</Link> /{" "}
          <Link href="/blog" className="hover:text-[var(--brand)]">Blog</Link>
        </nav>

        {/* Header */}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#888]">
          <span className="rounded-full bg-[rgba(129,60,149,0.1)] text-[var(--brand)] px-3 py-1 font-medium">{post.tag}</span>
          <span>{minutes} min read</span>
          <span aria-hidden>·</span>
          <time dateTime={post.updated ?? post.date}>
            {post.updated ? `Updated ${fmt(post.updated)}` : fmt(post.date)}
          </time>
        </div>
        <h1 className="font-serif text-3xl sm:text-4xl md:text-[2.75rem] leading-tight text-[#111111] mt-3">{post.title}</h1>
        <span className="block w-12 h-[2px] bg-[var(--gold)] mt-5 mb-6"></span>

        <Figure p={post.cover} sizes="(max-width: 768px) 100vw, 768px" priority />

        <div className="mt-8 space-y-4">
          {post.intro.map((p, i) => (
            <p key={i} className={`leading-relaxed ${i === 0 ? "text-base sm:text-lg text-[#333]" : "text-sm sm:text-base text-[#555]"}`}>
              {p}
            </p>
          ))}
        </div>

        {/* In short */}
        <aside className="mt-8 rounded-xl border border-[rgba(201,166,107,0.6)] bg-[#fbf8f2] p-5 sm:p-6">
          <p className="text-[10px] tracking-[0.25em] uppercase text-[#9a7b45] mb-3">In short</p>
          <ul className="space-y-2">
            {post.takeaways.map((t) => (
              <li key={t} className="flex gap-3 text-sm text-[#333]">
                <span className="text-[var(--brand)] font-bold">✓</span>
                {t}
              </li>
            ))}
          </ul>
        </aside>

        {/* Sections */}
        {post.sections.map((s) => (
          <section key={s.heading} className="mt-12">
            <h2 className="font-serif text-2xl sm:text-[1.75rem] text-[#111111] mb-4">{s.heading}</h2>
            <div className="space-y-4">
              {s.body.map((b, i) => (
                <p key={i} className="text-sm sm:text-base text-[#555555] leading-relaxed">{b}</p>
              ))}
            </div>

            {s.image && (
              <div className="mt-6">
                <Figure p={s.image} sizes="(max-width: 768px) 100vw, 768px" />
              </div>
            )}

            {s.gallery && (
              <div className={`mt-6 grid grid-cols-2 gap-3 sm:gap-4 ${s.gallery.length % 3 === 0 ? "sm:grid-cols-3" : ""}`}>
                {s.gallery.map((g) => (
                  <Figure key={g.photo} p={g} grid sizes="(max-width: 768px) 67vw, 512px" />
                ))}
              </div>
            )}

            {s.tip && (
              <div className="mt-6 border-l-4 border-[var(--brand)] bg-[rgba(129,60,149,0.06)] rounded-r-lg px-5 py-4">
                <p className="text-sm text-[#333] leading-relaxed">
                  <span className="font-semibold text-[var(--brand)]">Tip: </span>
                  {s.tip}
                </p>
              </div>
            )}

            {s.link && (
              <Link href={s.link.href} className="mt-5 inline-block text-sm text-[var(--brand)] underline underline-offset-4">
                {s.link.label}{" "}&rarr;
              </Link>
            )}
          </section>
        ))}

        {/* FAQ */}
        {post.faq && (
          <section className="mt-14">
            <h2 className="font-serif text-2xl sm:text-[1.75rem] text-[#111111] mb-4">Common questions</h2>
            <div className="divide-y divide-[var(--border)] border-y border-[var(--border)]">
              {post.faq.map((f) => (
                <details key={f.q} className="group py-4">
                  <summary className="cursor-pointer list-none flex justify-between gap-4 text-sm sm:text-base text-[#111]">
                    {f.q}
                    <span className="text-[var(--brand)] transition group-open:rotate-45">+</span>
                  </summary>
                  <p className="mt-3 text-sm text-[#555] leading-relaxed">{f.a}</p>
                </details>
              ))}
            </div>
          </section>
        )}

        {/* CTA */}
        <div className="mt-12 rounded-xl bg-[#111] text-white p-6 md:p-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <p className="font-serif text-xl">Planning your home?</p>
            <p className="text-sm text-white/70 mt-1">
              Send us your flat size and what you want done.{" "}
              <Link href={`/services/${post.service.slug}`} className="underline underline-offset-4 text-white">
                About our {post.service.label.toLowerCase()} service
              </Link>
            </p>
          </div>
          <div className="flex gap-3 shrink-0">
            <a href="tel:+919822990577" className="text-xs sm:text-sm px-5 py-2.5 border border-white/60 hover:bg-white hover:text-black transition text-center">
              Call Now
            </a>
            <a
              href={`https://wa.me/919822990577?text=${encodeURIComponent(`Hi Ashwin Creations, I read "${post.title}" and would like to discuss my project.`)}`}
              className="text-xs sm:text-sm px-5 py-2.5 bg-[var(--brand)] text-white hover:bg-[var(--brand-dark)] transition text-center"
            >
              WhatsApp
            </a>
          </div>
        </div>
      </article>

      {/* More guides */}
      <div className="max-w-5xl mx-auto mt-16">
        <h2 className="font-serif text-2xl text-[#111111] mb-6">Keep reading</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
          {more.map((p) => (
            <Link key={p.slug} href={`/blog/${p.slug}`} className="group block">
              <div className="relative aspect-[4/3] overflow-hidden rounded-xl card-lift">
                <Image
                  src={photoSrc(p.cover.photo)}
                  alt={p.cover.caption}
                  fill
                  sizes="(max-width: 640px) 100vw, 33vw"
                  className="object-cover transition-transform duration-500 group-hover:scale-105"
                />
              </div>
              <p className="mt-3 text-xs text-[var(--brand)]">{p.tag}</p>
              <p className="font-serif text-lg leading-snug text-[#111] group-hover:text-[var(--brand)] transition-colors">{p.title}</p>
            </Link>
          ))}
        </div>
      </div>
    </main>
  );
}
