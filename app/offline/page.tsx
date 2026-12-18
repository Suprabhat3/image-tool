import React from "react";
import type { Metadata } from "next";
import SiteNav from "@/components/SiteNav";
import SiteFooter from "@/components/SiteFooter";
import Breadcrumbs from "@/components/Breadcrumbs";
import OfflineSettings from "@/components/offline/OfflineSettings";
import { buildPageMetadata, siteName } from "@/lib/seo";

export const metadata: Metadata = {
  ...buildPageMetadata({
    title: "Offline mode — Use the Tools Without Internet",
    description: `Save every ${siteName} tool on your device so it keeps working without an internet connection. Your files are still never uploaded.`,
    path: "/offline",
  }),
  // A settings page: useful to visitors, not to search results.
  robots: { index: false, follow: true },
};

const BREADCRUMBS = [
  { name: "Home", href: "/" },
  { name: "Offline mode", href: "/offline" },
];

const HOW_IT_WORKS = [
  {
    title: "Saved once, on this device",
    text: "Your browser keeps a copy of every page and tool. It stays until you remove it here, or until you clear this site’s data in your browser.",
  },
  {
    title: "Updates come by themselves",
    text: "When you’re online, a new version downloads quietly in the background, and only the parts that changed. It starts when you reload or next open the site, never in the middle of a task.",
  },
  {
    title: "Nothing about your files is stored",
    text: "Only the site itself is saved. The files you open are still processed in memory and never uploaded, online or offline.",
  },
];

export default function OfflinePage() {
  return (
    <>
      <SiteNav />

      <main id="main" tabIndex={-1} className="outline-none">
        <div className="mx-auto w-full max-w-3xl px-4 pt-4 pb-20 sm:px-6 sm:pt-6 sm:pb-28">
          <Breadcrumbs items={BREADCRUMBS} />

          <header className="mt-6">
            <h1 className="text-4xl leading-[1.04] font-black text-ink [font-stretch:115%] sm:text-6xl">
              Use {siteName} offline
            </h1>
            <p className="mt-4 max-w-[60ch] text-base text-ink-2 sm:text-lg">
              Save every tool on this device and it keeps working without an internet connection: on a plane, on a
              train, or when the Wi-Fi drops.
            </p>
          </header>

          <div className="mt-10">
            <OfflineSettings />
          </div>

          <section aria-labelledby="how-heading" className="mt-14">
            <h2 id="how-heading" className="text-2xl font-extrabold text-ink [font-stretch:110%] sm:text-3xl">
              How it works
            </h2>
            <dl className="mt-5 border-t-2 border-ink">
              {HOW_IT_WORKS.map((item) => (
                <div key={item.title} className="grid gap-1 border-b border-rule py-4 sm:grid-cols-[15rem_1fr] sm:gap-8">
                  <dt className="font-bold text-ink">{item.title}</dt>
                  <dd className="text-ink-2">{item.text}</dd>
                </div>
              ))}
            </dl>
          </section>

          <section aria-labelledby="app-heading" className="mt-14">
            <h2 id="app-heading" className="text-2xl font-extrabold text-ink [font-stretch:110%] sm:text-3xl">
              Open it like an app
            </h2>
            <p className="mt-3 max-w-[64ch] text-ink-2">
              Install {siteName} to open it from your home screen or desktop, in its own window.
            </p>
            <ul className="mt-5 max-w-[64ch] divide-y divide-rule border-y border-rule">
              <li className="py-3 text-ink-2">
                <span className="font-semibold text-ink">iPhone and iPad (Safari):</span> tap Share, then{" "}
                <span className="font-semibold text-ink">Add to Home Screen</span>. Safari can clear saved sites you
                haven’t opened for a few weeks; adding it to the Home Screen keeps the offline copy.
              </li>
              <li className="py-3 text-ink-2">
                <span className="font-semibold text-ink">Android (Chrome):</span> open the menu, then{" "}
                <span className="font-semibold text-ink">Add to Home screen</span> or{" "}
                <span className="font-semibold text-ink">Install app</span>.
              </li>
              <li className="py-3 text-ink-2">
                <span className="font-semibold text-ink">Computer (Chrome or Edge):</span> select the install icon at
                the right of the address bar.
              </li>
            </ul>
          </section>
        </div>
      </main>

      <SiteFooter />
    </>
  );
}
