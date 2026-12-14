import React from "react";
import Link from "next/link";

/**
 * "Why it's safe", shown rather than asserted: a ledger of where each thing
 * goes, including the one thing that does travel (the tool's own code), and
 * steps anyone can follow to check it in their own browser.
 *
 * Keep this honest: tools lazy-load parts of their own code from this site
 * (pdf.js worker, HEIC converter) and HTML to PDF fetches resources the HTML
 * links to, so we do not claim every tool works offline.
 */
const LEDGER: { item: string; where: React.ReactNode }[] = [
  { item: "Your file", where: "Read from this device by your browser. It is never sent to a server." },
  { item: "The work", where: "Done in this browser tab, using your device’s own processor and memory." },
  { item: "The result", where: "Saved from the page straight into your downloads folder." },
  {
    item: "What does come over the internet",
    where: (
      <>
        The page and the tool’s own code, all from this site. Some tools load extra parts (like the PDF reader
        behind page previews) when they start. That is code coming to you. Your file doesn’t go the other way.
      </>
    ),
  },
  { item: "After you close the tab", where: "Nothing is kept. There is no account and no copy anywhere else." },
];

export default function ProofSection() {
  return (
    <section aria-labelledby="proof-heading" className="grid gap-10 lg:grid-cols-12 lg:gap-12">
      <div className="lg:col-span-7">
        <h2 id="proof-heading" className="text-2xl font-extrabold text-ink [font-stretch:112%] sm:text-4xl">
          Where your file goes: nowhere
        </h2>
        <p className="mt-3 max-w-[60ch] text-ink-2 sm:text-lg">
          Each tool is a small program that runs inside your browser tab. Most file sites send your file to their
          computers to do the work. These tools do the work on yours.
        </p>

        <dl className="mt-6 border-t-2 border-ink">
          {LEDGER.map(({ item, where }) => (
            <div key={item} className="grid gap-1 border-b border-rule py-3.5 sm:grid-cols-[13rem_1fr] sm:gap-6">
              <dt className="font-bold text-ink">{item}</dt>
              <dd className="text-ink-2">{where}</dd>
            </div>
          ))}
        </dl>
      </div>

      <div className="lg:col-span-5">
        <div className="rounded-lg border border-rule bg-card p-5 shadow-paper sm:p-6">
          <h3 className="text-xl font-extrabold text-ink [font-stretch:110%]">Check it yourself</h3>
          <p className="mt-1 text-sm text-ink-3">On a computer, in about a minute.</p>
          <ol className="mt-4 flex flex-col gap-4">
            <li className="flex gap-3">
              <span aria-hidden="true" className="w-5 shrink-0 font-type font-bold text-ink-3 tabular">1</span>
              <p className="text-ink-2">
                Open any tool, then open your browser’s developer tools (<kbd className="font-semibold">F12</kbd> on
                Windows, <kbd className="font-semibold">⌘ ⌥ I</kbd> on a Mac) and choose the <strong>Network</strong> tab.
              </p>
            </li>
            <li className="flex gap-3">
              <span aria-hidden="true" className="w-5 shrink-0 font-type font-bold text-ink-3 tabular">2</span>
              <p className="text-ink-2">Choose a file and run the tool as usual.</p>
            </li>
            <li className="flex gap-3">
              <span aria-hidden="true" className="w-5 shrink-0 font-type font-bold text-ink-3 tabular">3</span>
              <p className="text-ink-2">
                Read the list. You’ll see the page fetching its own code, but no request that carries your file, however
                big it is.
              </p>
            </li>
          </ol>
          <p className="mt-5 border-t border-rule pt-4 text-sm text-ink-2">
            The full details are on the <Link href="/privacy" className="font-semibold text-ink underline">privacy page</Link>.
          </p>
        </div>
      </div>
    </section>
  );
}
