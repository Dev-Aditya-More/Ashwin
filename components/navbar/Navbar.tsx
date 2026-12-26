"use client";
import Link from "next/link";
import { useRouter, usePathname } from "next/navigation";
import { useState, useEffect } from "react";
import { Menu, X } from "lucide-react";
import { Logo } from "@/components/brand/Logo";

export default function Navbar() {
  const router = useRouter();
  const pathname = usePathname();
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40);
    onScroll();
    window.addEventListener("scroll", onScroll);
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // See-through only over the home page photo; on white pages the light menu text needs the dark bar.
  const solid = scrolled || menuOpen || pathname !== "/";

  // "page" links are real routes Google can crawl directly.
  // "anchor" links only exist as sections on the homepage.
  const links: { label: string; href: string; type: "page" | "anchor" }[] = [
    { label: "Home", href: "/", type: "anchor" },
    { label: "Portfolio", href: "/portfolio", type: "page" },
    { label: "Services", href: "/services", type: "page" },
    { label: "Blog", href: "/blog", type: "page" },
    { label: "About", href: "/#about", type: "anchor" },
    { label: "Contact", href: "/#contact", type: "anchor" },
  ];

  const handleAnchorClick = (
    e: React.MouseEvent<HTMLAnchorElement>,
    href: string
  ) => {
    e.preventDefault();
    const id = href === "/" ? "home" : href.replace("/#", "");

    // If we're on the home page, scroll to the section
    if (pathname === "/") {
      const element = document.getElementById(id);
      if (element) {
        element.scrollIntoView({ behavior: "smooth" });
        window.history.replaceState(null, "", `#${id}`);
      }
    } else {
      // If we're on a sub-page, navigate to home with the hash
      router.push(`/#${id}`);
    }
    setMenuOpen(false);
  };

  return (
    <header
      className={`fixed top-0 left-0 right-0 z-50 transition-all duration-500 ${
        solid
          ? "bg-black border-b border-white/10 shadow-[0_8px_30px_-10px_rgba(0,0,0,0.6)]"
          : "bg-gradient-to-b from-black/80 via-black/40 to-transparent"
      }`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 md:px-10 flex items-center h-[70px] md:h-[84px] transition-all">
        {/* Logo (also balances the hamburger/spacer on the right for centering) */}
        <div className="flex-1 flex items-center">
          <Link href="/" onClick={() => setMenuOpen(false)} className="flex items-center">
            <Logo variant="light" className="h-12 md:h-14 w-auto" />
          </Link>
        </div>

        {/* Desktop Nav (centered) */}
        <nav className="hidden lg:flex items-center gap-10 px-6 py-2">
          {links.map((link) => (
            <Link
              key={link.label}
              href={link.href}
              onClick={
                link.type === "anchor"
                  ? (e) => handleAnchorClick(e, link.href)
                  : () => setMenuOpen(false)
              }
              className="group relative text-[11px] tracking-[0.22em] uppercase text-white/80 hover:text-white transition"
            >
              <span className="relative">
                {link.label}
                <span className="absolute left-0 -bottom-1 w-0 h-[1px] bg-[var(--gold)] transition-all duration-300 group-hover:w-full"></span>
              </span>
            </Link>
          ))}
        </nav>

        {/* Right side */}
        <div className="flex-1 flex justify-end">
          <button
            type="button"
            aria-label={menuOpen ? "Close menu" : "Open menu"}
            aria-expanded={menuOpen}
            className="lg:hidden -mr-3 flex size-12 items-center justify-center text-white"
            onClick={() => setMenuOpen(!menuOpen)}
          >
            {menuOpen ? <X size={28} /> : <Menu size={28} />}
          </button>
        </div>
      </div>

      {/* Mobile Menu */}
      {menuOpen && (
        <div className="lg:hidden max-h-[calc(100svh-70px)] overflow-y-auto border-t border-white/10 bg-black px-6 py-4 md:px-10 grid grid-cols-1 sm:grid-cols-2 sm:gap-x-10">
          {links.map((link) => (
            <Link
              key={link.label}
              href={link.href}
              onClick={
                link.type === "anchor"
                  ? (e) => handleAnchorClick(e, link.href)
                  : () => setMenuOpen(false)
              }
              className="border-b border-white/10 py-4 text-sm uppercase tracking-widest text-white/80 hover:text-[var(--gold-light)] transition"
            >
              {link.label}
            </Link>
          ))}
        </div>
      )}
    </header>
  );
}
