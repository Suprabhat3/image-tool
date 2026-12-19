import React from "react";
import Link from "next/link";
import LegalPage, { LEGAL_LINK as LINK, LEGAL_LIST as LIST, type LegalSection } from "@/components/site/LegalPage";
import { buildPageMetadata, siteName } from "@/lib/seo";

export const metadata = buildPageMetadata({
  title: "Terms and Conditions",
  description:
    "The terms for using NothingUploaded: free image and PDF tools that run in your browser. Your files stay yours, use the tools lawfully, and check results before you rely on them.",
  keywords: ["nothinguploaded terms", "terms of use", "terms and conditions"],
  path: "/terms",
});

const UPDATED = "14 December 2026";

const BREADCRUMBS = [
  { name: "Home", href: "/" },
  { name: "Terms and Conditions", href: "/terms" },
];

const SUMMARY = [
  { label: "Price", value: "Free" },
  { label: "Account needed", value: "No" },
  { label: "Who owns your files", value: "You" },
  { label: "Watermarks added", value: "None" },
  { label: "Check results before use", value: "Yes" },
];

const CONTACT = (
  <a href="https://suprabhat.site" target="_blank" rel="noopener noreferrer" className={LINK}>
    suprabhat.site
  </a>
);

const SECTIONS: LegalSection[] = [
  {
    id: "agreement",
    title: "Agreeing to these terms",
    body: (
      <>
        <p>
          These terms apply to your use of the {siteName} website and every tool on it (together, “the service”), which
          is run by an independent developer (“we”, “us”). By using the service you agree to these terms and to the{" "}
          <Link href="/privacy" className={LINK}>
            Privacy Policy
          </Link>
          . If you don’t agree, please don’t use the service.
        </p>
        <p>
          If you use the service on behalf of a company or other organisation, you confirm you’re allowed to accept these
          terms for it.
        </p>
      </>
    ),
  },
  {
    id: "service",
    title: "What the service is",
    body: (
      <>
        <p>
          {siteName} provides free tools for working with images and documents: compressing, resizing, cropping and
          converting images; scanning to PDF; merging, splitting, rotating, compressing and numbering PDFs; and converting
          Word, Excel, PowerPoint, HTML and Markdown files to PDF, and PDF to Word.
        </p>
        <p>
          The tools run inside your web browser on your own device. Your files are not uploaded to us, as explained in the
          Privacy Policy. Because of this, how fast a tool works, and how large a file it can handle, depends on your
          device, its memory and your browser.
        </p>
      </>
    ),
  },
  {
    id: "free",
    title: "Free to use, no account",
    body: (
      <p>
        The service is free. There is no account, subscription, daily limit or watermark. You may use it for personal,
        educational and commercial work. We may add, change or remove tools, and if we ever introduce paid features, we
        will say so clearly before you use them; nothing you have already done will be charged for.
      </p>
    ),
  },
  {
    id: "your-files",
    title: "Your files and results",
    body: (
      <>
        <p>
          You keep all rights to the files you open and the results you create. We don’t claim any ownership of them, and
          because they never reach us, we never see, store or use them.
        </p>
        <p>
          You are responsible for the files you use and for having the right to use them. Only process files you own, or
          that you have permission or a lawful reason to work with. Keep your own copy of the original files: the tools
          create new files and don’t change your originals, but we can’t recover anything for you.
        </p>
      </>
    ),
  },
  {
    id: "acceptable-use",
    title: "Acceptable use",
    body: (
      <>
        <p>You agree not to use the service to:</p>
        <ul className={LIST}>
          <li>Break any law, or help anyone else break one.</li>
          <li>Create, edit or convert material that is illegal, including child sexual abuse material.</li>
          <li>
            Forge, falsify or tamper with documents, such as identity papers, certificates, official forms, financial
            records or signatures, with intent to deceive.
          </li>
          <li>Infringe copyright, trademarks or other rights, or remove copyright notices or protection you don’t have the right to remove.</li>
          <li>Harass, defame or invade the privacy of others, for example by processing images of people without a lawful reason.</li>
          <li>
            Attack, overload, scrape at scale, reverse engineer for abuse, or otherwise interfere with the website or the
            servers that deliver it.
          </li>
          <li>Pass the service off as your own, or copy its design, name or branding in a way that could confuse people.</li>
        </ul>
        <p>Because the tools run on your device, you alone are responsible for what you do with them.</p>
      </>
    ),
  },
  {
    id: "results",
    title: "Check your results",
    body: (
      <>
        <p>
          The tools aim for good results, but file processing is not perfect. Please check every result before you rely on
          it, send it, submit it or delete your originals. In particular:
        </p>
        <ul className={LIST}>
          <li>Compression reduces quality. A smaller file may look softer or show artefacts.</li>
          <li>
            Converting documents (for example Word, Excel or PowerPoint to PDF, or PDF to Word) may change layout, fonts,
            formatting, images or page breaks, and some content may not carry across.
          </li>
          <li>Resizing or cropping to a preset may not meet every form’s exact rules. Check the requirements of the place you’re submitting to.</li>
          <li>File sizes shown are estimates until the result is made; the downloaded file is what counts.</li>
          <li>Large files or batches may be slow, or fail, on devices with limited memory.</li>
        </ul>
        <p>
          You are responsible for making sure a result is suitable, accurate and accepted wherever you use it, especially
          for legal, official, financial, medical or academic documents.
        </p>
      </>
    ),
  },
  {
    id: "ip",
    title: "Our content and open-source software",
    body: (
      <>
        <p>
          The {siteName} name, logo, design, text and site code belong to us or our licensors. You may link to the site
          and share it freely, but you may not copy the site, its branding or its content to run a competing or
          confusingly similar service without permission.
        </p>
        <p>
          The tools are built with open-source software, including pdf-lib, PDF.js, jsPDF, browser-image-compression,
          heic2any, docx-editor, pptx-renderer, docx, SheetJS, html2canvas, JSZip and Marked. Each is used under its own licence, and nothing
          in these terms limits your rights under those licences.
        </p>
      </>
    ),
  },
  {
    id: "warranty",
    title: "No warranty",
    body: (
      <p>
        The service is provided free, “as is” and “as available”. To the fullest extent the law allows, we make no
        promises or warranties, express or implied, that it will be available, uninterrupted, error-free, secure, fit for
        a particular purpose, or that results will be accurate or meet your needs. Some places don’t allow certain
        warranties to be excluded, so some of this may not apply to you.
      </p>
    ),
  },
  {
    id: "liability",
    title: "Limitation of liability",
    body: (
      <>
        <p>
          To the fullest extent the law allows, we are not liable for any indirect, incidental, special or consequential
          loss, or for any loss of data, files, profits, business, opportunity or reputation, arising from your use of, or
          inability to use, the service, including a rejected submission, a missed deadline or a damaged or lost file.
        </p>
        <p>
          Because the service is free, our total liability for any claim connected with it is limited to the greater of
          the amount you paid us for it (which is nothing) or the smallest amount the law permits.
        </p>
        <p>
          Nothing in these terms limits liability that cannot legally be limited, such as for fraud, or for death or
          personal injury caused by negligence, or your rights as a consumer under the laws of the country where you live.
        </p>
      </>
    ),
  },
  {
    id: "indemnity",
    title: "Your responsibility to us",
    body: (
      <p>
        If you misuse the service or break these terms, and someone makes a claim against us because of it, you agree to
        cover the reasonable losses and costs this causes us, to the extent the law allows.
      </p>
    ),
  },
  {
    id: "availability",
    title: "Availability and changes to the service",
    body: (
      <p>
        We may update, change, pause or stop the service, or any tool, at any time and without notice, for example for
        maintenance, security or because a feature is no longer practical. We may block access for anyone who abuses the
        service or the servers that deliver it.
      </p>
    ),
  },
  {
    id: "links",
    title: "Links to other websites",
    body: (
      <p>
        The site may link to other websites. We don’t control them and aren’t responsible for their content, products or
        privacy practices. Visiting them is at your own risk and under their own terms.
      </p>
    ),
  },
  {
    id: "law",
    title: "Governing law and disputes",
    body: (
      <>
        <p>
          These terms are governed by the laws of the country where the operator of {siteName} is based. If you use the
          service as a consumer, you also keep any protections given to you by the mandatory laws of the country where you
          live, and you may bring a claim in your local courts.
        </p>
        <p>
          If you have a problem, please contact us first via {CONTACT}. Most issues can be sorted out quickly and
          informally.
        </p>
      </>
    ),
  },
  {
    id: "general",
    title: "General",
    body: (
      <ul className={LIST}>
        <li>
          These terms and the Privacy Policy are the whole agreement between you and us about the service.
        </li>
        <li>If any part of these terms is found to be unenforceable, the rest stays in effect.</li>
        <li>If we don’t enforce a term straight away, we haven’t given up the right to enforce it later.</li>
        <li>You may not transfer your rights under these terms. We may transfer ours if the service changes hands.</li>
      </ul>
    ),
  },
  {
    id: "changes",
    title: "Changes to these terms",
    body: (
      <p>
        We may update these terms from time to time. The date at the top of this page shows when they last changed.
        Changes apply from that date; if you keep using the service afterwards, you accept the updated terms.
      </p>
    ),
  },
  {
    id: "contact",
    title: "Contact",
    body: <p>Questions about these terms? Get in touch via {CONTACT}.</p>,
  },
];

export default function Terms() {
  return (
    <LegalPage
      breadcrumbs={BREADCRUMBS}
      title="Terms and Conditions"
      intro={
        <p>
          The rules for using {siteName}, in plain language. The short version: the tools are free, your files stay
          yours, use them lawfully, and check results before you rely on them.
        </p>
      }
      updated={UPDATED}
      summary={SUMMARY}
      sections={SECTIONS}
    />
  );
}
