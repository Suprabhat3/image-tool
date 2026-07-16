import Link from "next/link";
import { Globe, Twitter, Linkedin } from "lucide-react";
import { imageTools, pdfTools } from "@/lib/tools-config";

const companyLinks = [
  { href: "/tools", label: "All Tools" },
  { href: "/features", label: "Features" },
  { href: "/faq", label: "FAQ" },
  { href: "/privacy", label: "Privacy" },
];

function FooterColumn({
  title,
  titleHref,
  links,
}: {
  title: string;
  titleHref?: string;
  links: { href: string; label: string }[];
}) {
  return (
    <div className="space-y-3">
      {titleHref ? (
        <Link href={titleHref} className="text-sm font-bold text-foreground hover:text-primary transition-colors">
          {title}
        </Link>
      ) : (
        <p className="text-sm font-bold text-foreground">{title}</p>
      )}
      <ul className="space-y-2">
        {links.map((link) => (
          <li key={link.href + link.label}>
            <Link
              href={link.href}
              className="text-sm text-secondary-foreground hover:text-primary transition-colors"
            >
              {link.label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function SiteFooter() {
  const pdfConvertLinks = pdfTools
    .filter((t) => t.href.includes("to-pdf") || t.href === "/pdf-converter")
    .map(({ href, title }) => ({ href, label: title }));
  const pdfEditLinks = pdfTools
    .filter((t) => !t.href.includes("to-pdf") && t.href !== "/pdf-converter")
    .map(({ href, title }) => ({ href, label: title }));

  return (
    <footer className="relative z-10 w-full mt-auto py-10 px-4 border-t border-primary/10 bg-white/20 backdrop-blur-sm">
      <div className="max-w-6xl mx-auto space-y-10">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-8 text-left">
          <FooterColumn
            title="Image Tools"
            titleHref="/image-tools"
            links={imageTools.map(({ href, title }) => ({ href, label: title }))}
          />
          <FooterColumn title="Convert to PDF" titleHref="/pdf-tools" links={pdfConvertLinks} />
          <FooterColumn title="Edit PDFs" titleHref="/pdf-tools" links={pdfEditLinks} />
          <FooterColumn title="TinyTools" links={companyLinks} />
        </div>

        <div className="flex flex-col items-center gap-4 text-center border-t border-primary/10 pt-8">
          <p className="text-sm text-secondary-foreground/70 max-w-md leading-relaxed">
            100% client-side processing. Your files never leave your device.
          </p>
          <div className="flex items-center gap-3">
            <a href="https://suprabhat.site" target="_blank" rel="noopener noreferrer" aria-label="Website" className="p-2 bg-white/60 hover:bg-white rounded-full shadow-sm hover:text-primary transition-all border border-primary/10">
              <Globe className="w-4 h-4" />
            </a>
            <a href="https://x.com/suprabhat_3" target="_blank" rel="noopener noreferrer" aria-label="X (Twitter)" className="p-2 bg-white/60 hover:bg-white rounded-full shadow-sm hover:text-primary transition-all border border-primary/10">
              <Twitter className="w-4 h-4" />
            </a>
            <a href="https://www.linkedin.com/in/suprabhatt" target="_blank" rel="noopener noreferrer" aria-label="LinkedIn" className="p-2 bg-white/60 hover:bg-white rounded-full shadow-sm hover:text-primary transition-all border border-primary/10">
              <Linkedin className="w-4 h-4" />
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}
