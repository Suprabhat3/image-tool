import React from "react";
import Link from "next/link";
import {
  Lock,
  Database,
  EyeOff,
  ShieldCheck,
  Cookie,
  BarChart3,
  WifiOff,
  Mail,
  ArrowRight,
} from "lucide-react";
import SiteNav from "@/components/SiteNav";
import SiteFooter from "@/components/SiteFooter";
import Breadcrumbs from "@/components/Breadcrumbs";
import JsonLd from "@/components/JsonLd";
import { buildPageMetadata, breadcrumbLd } from "@/lib/seo";

export const metadata = buildPageMetadata({
  title: "Privacy — Your Files Never Leave Your Device",
  description:
    "TinyTools' full privacy policy: zero file uploads, zero storage, no accounts, no invasive tracking. Read exactly what happens (and doesn't) when you use our image and PDF tools.",
  keywords: [
    "private image tool",
    "no upload pdf tools",
    "privacy first file tools",
    "client-side processing privacy",
  ],
  path: "/privacy",
});

const BREADCRUMBS = [
  { name: "Home", href: "/" },
  { name: "Privacy", href: "/privacy" },
];

const AT_A_GLANCE = [
  { label: "Files uploaded", value: "Never" },
  { label: "Files stored by us", value: "Never" },
  { label: "Account required", value: "No" },
  { label: "Ad trackers", value: "None" },
  { label: "Watermarks", value: "None" },
  { label: "Works offline", value: "Yes" },
];

export default function Privacy() {
  return (
    <main className="min-h-screen bg-background relative overflow-hidden flex flex-col font-sans">
      <JsonLd data={breadcrumbLd(BREADCRUMBS)} />

      <div className="absolute inset-0 bg-grid-pattern pointer-events-none z-0"></div>
      <div className="absolute bottom-[-10%] left-[-10%] w-150 h-150 bg-emerald-200/50 rounded-full mix-blend-multiply filter blur-[120px] animate-blob z-0"></div>
      <div className="absolute top-[-10%] right-[-10%] w-125 h-125 bg-primary/20 rounded-full mix-blend-multiply filter blur-[120px] animate-blob animation-delay-2000 z-0"></div>

      <SiteNav />

      <div className="relative z-10 w-full max-w-4xl mx-auto px-4 pt-4 pb-16 sm:pb-24 flex flex-col gap-12 sm:gap-16">
        <Breadcrumbs items={BREADCRUMBS} />

        <header className="text-center space-y-4 animate-fade-in-up">
          <div className="inline-flex items-center justify-center p-4 bg-primary/10 rounded-full mb-4">
            <Lock className="w-10 h-10 text-primary" />
          </div>
          <h1 className="text-4xl sm:text-6xl font-black tracking-tighter text-foreground">
            Total Privacy, <br />
            <span className="bg-linear-to-r from-primary via-emerald-400 to-teal-400 bg-clip-text text-transparent">
              By Design.
            </span>
          </h1>
          <p className="text-lg sm:text-xl text-secondary-foreground mx-auto font-medium max-w-2xl">
            We built TinyTools with a radical premise: what if we didn&apos;t
            collect any data at all? Here&apos;s the complete picture of what
            happens — and what never happens — when you use our tools.
          </p>
          <p className="text-xs font-semibold text-secondary-foreground/60 uppercase tracking-wide">
            Last updated: July 16, 2026
          </p>
        </header>

        {/* At a glance */}
        <section className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {AT_A_GLANCE.map((item) => (
            <div key={item.label} className="p-4 bg-white/50 backdrop-blur-xl border border-white/50 rounded-2xl text-center shadow-sm">
              <p className="text-lg font-black text-primary">{item.value}</p>
              <p className="text-xs font-semibold text-secondary-foreground">{item.label}</p>
            </div>
          ))}
        </section>

        <div className="glass-panel p-8 sm:p-12 rounded-3xl border border-white/50 shadow-xl space-y-12 animate-fade-in-up">
          <section className="space-y-4">
            <h2 className="text-2xl font-bold flex items-center gap-3 text-foreground">
              <EyeOff className="text-primary w-6 h-6" /> Zero uploads — how it actually works
            </h2>
            <p className="text-secondary-foreground leading-relaxed">
              When you use any tool on this site, your files are{" "}
              <strong>never</strong> transmitted across the internet. There is
              no server-side processing pipeline. Instead, visiting a tool page
              downloads a small web application to your browser, and that app
              does all the work — reading, rendering, compressing, converting,
              merging — using your own device&apos;s CPU and memory, inside the
              browser&apos;s security sandbox.
            </p>
            <p className="text-secondary-foreground leading-relaxed">
              You can verify this yourself: open your browser&apos;s developer
              tools, watch the Network tab while processing a file, and
              you&apos;ll see that no file data leaves your machine. Once a
              page has loaded you can even disconnect from the internet
              entirely and keep working.
            </p>
          </section>

          <section className="space-y-4">
            <h2 className="text-2xl font-bold flex items-center gap-3 text-foreground">
              <Database className="text-primary w-6 h-6" /> Zero storage
            </h2>
            <p className="text-secondary-foreground leading-relaxed">
              Because we never receive your files, there is no cloud copy to
              store, leak, or &quot;delete after 24 hours&quot;. Your photos
              and documents sit on your local drive before, during, and after
              processing. When you hit Download, the browser simply saves the
              result from the page&apos;s own memory into your downloads
              folder. Closing the tab releases everything — the tool retains
              nothing.
            </p>
          </section>

          <section className="space-y-4">
            <h2 className="text-2xl font-bold flex items-center gap-3 text-foreground">
              <ShieldCheck className="text-primary w-6 h-6" /> What we never collect
            </h2>
            <ul className="space-y-2 text-secondary-foreground leading-relaxed list-disc list-inside">
              <li>Your files, file names, or file contents — they never reach us.</li>
              <li>Accounts, emails, passwords, or phone numbers — there is nothing to sign up for.</li>
              <li>Payment details — everything is free, so we never ask.</li>
              <li>Precise location, contacts, or anything read from your device beyond the file you explicitly open in a tool.</li>
            </ul>
          </section>

          <section className="space-y-4">
            <h2 className="text-2xl font-bold flex items-center gap-3 text-foreground">
              <Cookie className="text-primary w-6 h-6" /> Local storage & cookies
            </h2>
            <p className="text-secondary-foreground leading-relaxed">
              The site keeps a few small, non-identifying values in your
              browser&apos;s local storage — for example, whether you&apos;ve
              already seen the first-time hint on the image editor. These
              values never leave your browser, contain no personal data, and
              you can clear them any time through your browser&apos;s site-data
              settings. We do not use advertising or cross-site tracking
              cookies.
            </p>
          </section>

          <section className="space-y-4">
            <h2 className="text-2xl font-bold flex items-center gap-3 text-foreground">
              <BarChart3 className="text-primary w-6 h-6" /> Analytics
            </h2>
            <p className="text-secondary-foreground leading-relaxed">
              We rely only on basic, privacy-respecting analytics to understand
              general website traffic — anonymous page-view counts, scrubbed of
              personally identifiable information. No ad networks, no
              fingerprinting, no selling of data. Analytics tell us{" "}
              <em>how many</em> people visited a page, never <em>who</em> or{" "}
              <em>what files they worked on</em>.
            </p>
          </section>

          <section className="space-y-4">
            <h2 className="text-2xl font-bold flex items-center gap-3 text-foreground">
              <WifiOff className="text-primary w-6 h-6" /> The offline test
            </h2>
            <p className="text-secondary-foreground leading-relaxed">
              The simplest proof of everything above: load any tool, switch
              your device to airplane mode, and process a file. It works —
              because there was never a server involved in the first place.
            </p>
          </section>

          <section className="space-y-4">
            <h2 className="text-2xl font-bold flex items-center gap-3 text-foreground">
              <Mail className="text-primary w-6 h-6" /> Questions or concerns
            </h2>
            <p className="text-secondary-foreground leading-relaxed">
              If anything here is unclear, or you believe the site behaves
              differently from what&apos;s described, reach out via{" "}
              <a
                href="https://suprabhat.site"
                target="_blank"
                rel="noopener noreferrer"
                className="text-primary font-semibold hover:underline"
              >
                suprabhat.site
              </a>
              . If this policy ever changes materially, the &quot;last
              updated&quot; date at the top of this page will reflect it.
            </p>
          </section>
        </div>

        <section className="text-center space-y-4">
          <p className="text-secondary-foreground">
            Privacy shouldn&apos;t cost convenience — try any tool and see.
          </p>
          <Link
            href="/tools"
            className="inline-flex items-center gap-2 px-6 py-3 bg-primary text-white font-bold rounded-2xl shadow-lg hover:shadow-xl hover:-translate-y-0.5 transition-all"
          >
            Browse All Tools <ArrowRight className="w-4 h-4" />
          </Link>
        </section>
      </div>

      <SiteFooter />
    </main>
  );
}
