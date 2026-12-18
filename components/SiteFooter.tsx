import React from "react";
import Link from "next/link";
import { Logo } from "@/components/ui/Logo";
import { siteName } from "@/lib/seo";
import { DRAWERS, type DrawerKey } from "@/components/site/catalog";

const PAGES = [
  { href: "/tools", label: "All tools" },
  { href: "/features", label: "Features" },
  { href: "/faq", label: "FAQ" },
  { href: "/offline", label: "Use offline" },
  { href: "/privacy", label: "Privacy" },
  { href: "/terms", label: "Terms" },
];

const tabTone: Record<DrawerKey, string> = {
  image: "bg-image",
  pdf: "bg-pdf",
};

/** Ink-black footer: every tool by drawer, the plain privacy line, nothing invented. */
export default function SiteFooter() {
  return (
    <footer className="bg-ink text-white/80">
      <div className="mx-auto w-full max-w-6xl px-4 pt-12 pb-8 sm:px-6 sm:pt-16">
        <div className="grid gap-10 md:grid-cols-12">
          <div className="md:col-span-4">
            <Link href="/" className="inline-flex rounded-md focus-visible:outline-marker">
              <Logo tone="light" />
              <span className="sr-only"> home</span>
            </Link>
            <p className="mt-4 max-w-[34ch] text-white/80">
              Free image and PDF tools that work inside your browser. Your files stay on your device and are never
              uploaded.
            </p>
            <p className="mt-3 text-sm text-white/60">No account. No limits. No watermark.</p>
          </div>

          {(Object.keys(DRAWERS) as DrawerKey[]).map((key) => {
            const drawer = DRAWERS[key];
            return (
              <nav key={key} aria-labelledby={`footer-${key}`} className="md:col-span-3">
                <h2 id={`footer-${key}`}>
                  <Link
                    href={drawer.href}
                    className={`inline-flex rounded-t-[7px] px-3 pt-1 pb-1.5 font-type text-sm font-bold uppercase tracking-wide text-white focus-visible:outline-marker ${tabTone[key]}`}
                  >
                    {drawer.label}
                  </Link>
                </h2>
                <ul role="list" className="border-t border-white/20 pt-2">
                  {drawer.tools.map((tool) => (
                    <li key={tool.href}>
                      <Link
                        href={tool.href}
                        className="target inline-flex items-center py-1 text-sm text-white/80 hover:text-white hover:underline focus-visible:outline-marker"
                      >
                        {tool.title}
                      </Link>
                    </li>
                  ))}
                </ul>
              </nav>
            );
          })}

          <nav aria-labelledby="footer-site" className="md:col-span-2">
            <h2 id="footer-site" className="pt-1 pb-1.5 text-sm font-bold text-white">
              {siteName}
            </h2>
            <ul role="list" className="border-t border-white/20 pt-2">
              {PAGES.map((page) => (
                <li key={page.href}>
                  <Link
                    href={page.href}
                    className="target inline-flex items-center py-1 text-sm text-white/80 hover:text-white hover:underline focus-visible:outline-marker"
                  >
                    {page.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>

        <div className="mt-12 flex flex-col gap-2 border-t border-white/20 pt-6 text-sm text-white/60 sm:flex-row sm:items-center sm:justify-between">
          <p>Files are processed on your device. Nothing you open here is sent to us.</p>
          <p>
            © {new Date().getFullYear()} {siteName}
          </p>
        </div>
      </div>
    </footer>
  );
}
