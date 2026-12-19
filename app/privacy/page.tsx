import React from "react";
import Link from "next/link";
import LegalPage, { LEGAL_LINK as LINK, LEGAL_LIST as LIST, type LegalSection } from "@/components/site/LegalPage";
import { ButtonLink } from "@/components/ui/Button";
import { buildPageMetadata, siteName } from "@/lib/seo";

export const metadata = buildPageMetadata({
  title: "Privacy Policy — Your Files Never Leave Your Device",
  description:
    "NothingUploaded privacy policy: files are processed in your browser and never uploaded or stored. No accounts, no cookies, no analytics or advertising. What happens, and what doesn’t.",
  keywords: ["private image tool", "no upload pdf tools", "privacy first file tools", "client-side processing privacy"],
  path: "/privacy",
});

const UPDATED = "14 December 2026";

const BREADCRUMBS = [
  { name: "Home", href: "/" },
  { name: "Privacy Policy", href: "/privacy" },
];

const SUMMARY = [
  { label: "Your files uploaded", value: "Never" },
  { label: "Your files stored by us", value: "Never" },
  { label: "Account needed", value: "No" },
  { label: "Cookies", value: "None" },
  { label: "Analytics or ads", value: "None" },
  { label: "Data sold or shared", value: "Never" },
];

const CONTACT = (
  <a href="https://suprabhat.site" target="_blank" rel="noopener noreferrer" className={LINK}>
    suprabhat.site
  </a>
);

const SECTIONS: LegalSection[] = [
  {
    id: "who",
    title: "Who we are and what this covers",
    body: (
      <>
        <p>
          {siteName} is a free set of image and PDF tools run by an independent developer (“we”, “us”). This policy
          explains what information is and isn’t handled when you visit the website or use any of its tools, including
          the tool pages, the image and PDF hubs and the task pages such as “compress image to 100 KB”.
        </p>
        <p>
          By design we collect almost nothing. Where this policy says we don’t do something, that’s because the site is
          built so it can’t, not just because we promise not to.
        </p>
      </>
    ),
  },
  {
    id: "files",
    title: "Your files stay on your device",
    body: (
      <>
        <p>
          When you use a tool, your file is not sent over the internet. Opening a tool page downloads a small program to
          your browser, and that program does the work (reading, compressing, resizing, converting, merging, splitting)
          using your device’s own processor and memory, inside the browser’s security sandbox.
        </p>
        <p>
          This applies to everything you open in a tool: the file itself, its name, its contents, any text, faces or
          signatures in it, and any hidden details it carries, such as photo location (EXIF) data or PDF metadata. None
          of it reaches us.
        </p>
        <p>
          When you press Download, the browser saves the result from the page’s memory into your downloads folder. If
          you choose a file on the homepage and then pick a tool, the file is handed to that tool in the page’s memory,
          not sent anywhere. Closing or reloading the tab releases everything. There’s no cloud copy to store, leak or
          “delete after 24 hours”.
        </p>
      </>
    ),
  },
  {
    id: "camera",
    title: "Camera and clipboard",
    body: (
      <>
        <p>
          <strong className="text-ink">Camera.</strong> Scan to PDF can use your camera, but only after you press the
          button to start it and your browser asks for your permission. The camera picture is shown and captured inside
          the page and is never recorded, streamed or uploaded. The camera turns off when you finish, leave the page or
          close the tab. You can refuse or withdraw camera permission at any time in your browser’s site settings, and
          choose photos from your device instead.
        </p>
        <p>
          <strong className="text-ink">Clipboard.</strong> Some tools let you paste an image. The page only sees what you
          paste, at the moment you paste it, and treats it like any other file you chose: it stays on your device.
        </p>
      </>
    ),
  },
  {
    id: "network",
    title: "What does travel over the internet",
    body: (
      <>
        <p>
          The pages, fonts and the tools’ code come to your device from our website. Some tools load extra code from our
          site when they start, such as the PDF reader behind page previews or the iPhone photo (HEIC) converter. In
          every case this is code coming to your device; your file is not part of the request.
        </p>
        <p>
          One exception you control: if you convert HTML or Markdown that links to images or stylesheets on other
          websites, your browser fetches those from the sites you linked, as it would for any web page. Those sites see
          that request under their own privacy policies. Content you paste or type directly is not sent anywhere.
        </p>
      </>
    ),
  },
  {
    id: "collect",
    title: "What we don’t collect",
    body: (
      <ul className={LIST}>
        <li>Your files, file names or what’s in them. They never reach us.</li>
        <li>Accounts, names, emails, passwords or phone numbers. There’s nothing to sign up for.</li>
        <li>Payment details. Everything is free.</li>
        <li>Camera images or video.</li>
        <li>Your precise location, contacts, or anything on your device beyond the file you choose to open in a tool.</li>
        <li>Browsing behaviour: no analytics, heatmaps, session recordings or fingerprinting.</li>
      </ul>
    ),
  },
  {
    id: "cookies",
    title: "Cookies and browser storage",
    body: (
      <>
        <p>
          The site sets no cookies of any kind: no advertising, analytics, tracking or preference cookies. It also
          doesn’t save anything in your browser’s local storage, session storage or databases. That’s why there’s no
          cookie banner: there is nothing to consent to.
        </p>
        <p>
          Your browser may keep its own ordinary cache of the site’s pages and code so they load faster next time. That
          cache is managed by your browser, holds no files you processed, and you can clear it at any time.
        </p>
      </>
    ),
  },
  {
    id: "logs",
    title: "Server and hosting logs",
    body: (
      <>
        <p>
          The website is delivered by a hosting provider. Like any website, the provider’s servers may automatically
          record standard technical details of each page request, such as your IP address, the page requested, the date
          and time, and your browser type. This is needed to deliver the site, keep it secure and stop abuse.
        </p>
        <p>
          These logs never contain your files, because your files are never sent. We don’t use them to build profiles,
          we don’t combine them with other data, and they are kept only as long as the hosting provider’s standard
          retention period.
        </p>
      </>
    ),
  },
  {
    id: "sharing",
    title: "Sharing and selling",
    body: (
      <p>
        We don’t sell, rent, trade or share personal information with anyone, including advertisers and data brokers.
        The only third party involved in running the site is the hosting provider described above, which processes
        request logs to deliver the site. We would disclose information only if required by law, and the only
        information we could ever have is those technical logs.
      </p>
    ),
  },
  {
    id: "third-party",
    title: "Links to other websites",
    body: (
      <p>
        The site may link to other websites, such as the developer’s own site. Once you leave {siteName}, the other
        site’s privacy policy applies, and we’re not responsible for how it handles your information.
      </p>
    ),
  },
  {
    id: "security",
    title: "Security",
    body: (
      <>
        <p>
          The site is served over HTTPS, so pages and code reach you encrypted and unaltered. Because your files never
          leave your device, the safest thing about them is that there’s no copy anywhere else to break into.
        </p>
        <p>
          Your files are as safe as your own device. If you use a shared or public computer, remember to remove the
          downloaded results from its downloads folder when you’re done.
        </p>
      </>
    ),
  },
  {
    id: "children",
    title: "Children",
    body: (
      <p>
        The site is a general tool, not aimed at children, and it doesn’t knowingly collect personal information from
        anyone, including children under 13 (or the minimum age in your country). Because no accounts or personal
        details are collected, there is no child’s data for us to hold.
      </p>
    ),
  },
  {
    id: "rights",
    title: "Your rights",
    body: (
      <>
        <p>
          Depending on where you live, laws such as the GDPR and UK GDPR, the California Consumer Privacy Act (CCPA/CPRA)
          and India’s Digital Personal Data Protection Act give you rights over your personal data: to know what is
          held, to get a copy, to correct or delete it, to object to or restrict its use, and not to be discriminated
          against for using these rights.
        </p>
        <p>
          We respect all of these rights. In practice we hold no personal data linked to you: no account, no files, no
          profile. The only possible personal data is an IP address in temporary hosting logs. If you’d like to ask
          about it, or make any other privacy request, contact us via {CONTACT}. You can also complain to the data
          protection authority where you live.
        </p>
        <p>
          The legal basis for processing those technical logs, where the GDPR applies, is our legitimate interest in
          delivering a secure, working website.
        </p>
      </>
    ),
  },
  {
    id: "international",
    title: "International visitors",
    body: (
      <p>
        The site can be used from anywhere. Your files are processed wherever your device is, so they never cross a
        border. Hosting providers may run servers in several countries, so the technical request logs described above
        may be handled outside the country you’re in.
      </p>
    ),
  },
  {
    id: "check",
    title: "Check it yourself",
    body: (
      <p>
        Open your browser’s developer tools (F12 on Windows, ⌘ ⌥ I on a Mac), choose the Network tab, and run any tool
        with a file. You’ll see the page fetching its own code, but no request that carries your file, however large it
        is. You can also load a tool, run it once, then turn off your internet connection: it keeps working on the next
        file.
      </p>
    ),
  },
  {
    id: "changes",
    title: "Changes to this policy",
    body: (
      <p>
        If the site changes in a way that affects your privacy, such as adding a feature that needs to send data
        somewhere, this policy will be updated before that change goes live and the date at the top will change. We will
        never quietly start uploading files.
      </p>
    ),
  },
  {
    id: "contact",
    title: "Contact",
    body: (
      <p>
        If anything here is unclear, or you think the site behaves differently from what’s described, get in touch via{" "}
        {CONTACT}. See also the{" "}
        <Link href="/terms" className={LINK}>
          Terms and Conditions
        </Link>
        .
      </p>
    ),
  },
];

export default function Privacy() {
  return (
    <LegalPage
      breadcrumbs={BREADCRUMBS}
      title="Privacy Policy: your files never leave your device"
      intro={<p>Here is what happens, and what never happens, when you use these tools.</p>}
      updated={UPDATED}
      summaryTitle="At a glance"
      summary={SUMMARY}
      sections={SECTIONS}
      footer={
        <section aria-labelledby="try-heading" className="flex flex-col items-start gap-4 border-t-2 border-ink pt-8">
          <h2 id="try-heading" className="text-2xl font-extrabold text-ink font-stretch-110%">
            See for yourself
          </h2>
          <p className="max-w-[60ch] text-ink-2">
            Pick any tool and watch the Network tab while it works. More answers are in the{" "}
            <Link href="/faq" className={LINK}>
              FAQ
            </Link>
            .
          </p>
          <ButtonLink href="/tools">See all tools</ButtonLink>
        </section>
      }
    />
  );
}
