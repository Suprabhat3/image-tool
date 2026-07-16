"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Menu,
  X,
  FileText,
  Image as ImageIcon,
  LayoutGrid,
  ChevronDown,
  ArrowRight,
} from "lucide-react";
import { imageTools, pdfTools, type ToolCard } from "@/lib/tools-config";

const categories = [
  {
    key: "image",
    label: "Image",
    href: "/image-tools",
    viewAllLabel: "All Image Tools",
    icon: ImageIcon,
    tools: imageTools,
  },
  {
    key: "pdf",
    label: "PDF",
    href: "/pdf-tools",
    viewAllLabel: "All PDF Tools",
    icon: FileText,
    tools: pdfTools.slice(0, 6),
  },
];

const simpleLinks = [
  { href: "/features", label: "Features" },
  { href: "/faq", label: "FAQ" },
];

function DropdownToolLink({ tool, onNavigate }: { tool: ToolCard; onNavigate: () => void }) {
  return (
    <Link
      href={tool.href}
      onClick={onNavigate}
      className="flex items-center gap-3 px-3 py-2 rounded-xl hover:bg-primary/5 transition-colors"
    >
      <div className={`w-8 h-8 ${tool.bg} rounded-lg flex items-center justify-center shrink-0`}>
        <tool.icon className={`w-4 h-4 ${tool.color}`} />
      </div>
      <div className="min-w-0">
        <p className="text-sm font-semibold text-foreground leading-tight">{tool.title}</p>
        <p className="text-xs text-secondary-foreground truncate">{tool.description}</p>
      </div>
    </Link>
  );
}

export default function SiteNav() {
  const [open, setOpen] = useState(false);
  const [openDropdown, setOpenDropdown] = useState<string | null>(null);
  const pathname = usePathname();
  const navRef = useRef<HTMLElement>(null);

  // Close menus on outside click and on route change.
  useEffect(() => {
    setOpen(false);
    setOpenDropdown(null);
  }, [pathname]);

  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (navRef.current && !navRef.current.contains(e.target as Node)) {
        setOpenDropdown(null);
      }
    };
    document.addEventListener("click", handleClick);
    return () => document.removeEventListener("click", handleClick);
  }, []);

  const isActive = (href: string) => {
    if (href === "/") return pathname === "/";
    return pathname === href || pathname.startsWith(href + "/");
  };

  const isCategoryActive = (category: (typeof categories)[number]) =>
    isActive(category.href) || category.tools.some((t) => isActive(t.href));

  const closeAll = () => {
    setOpen(false);
    setOpenDropdown(null);
  };

  return (
    <nav
      ref={navRef}
      className="relative z-30 w-full max-w-7xl mx-auto px-4 sm:px-6 py-4 sm:py-5 flex justify-between items-center"
    >
      <Link href="/" className="flex items-center gap-2 shrink-0 hover:opacity-80 transition-opacity">
        <img src="/image-logo.png" alt="TinyTools — free online image and PDF tools" className="h-8 sm:h-9 w-auto" />
      </Link>

      <div className="hidden md:flex items-center gap-1 lg:gap-2">
        <Link
          href="/tools"
          aria-current={isActive("/tools") ? "page" : undefined}
          className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-semibold transition-colors ${
            isActive("/tools")
              ? "bg-primary/10 text-primary"
              : "text-secondary-foreground hover:text-primary hover:bg-primary/5"
          }`}
        >
          <LayoutGrid className="w-3.5 h-3.5" /> All Tools
        </Link>

        {categories.map((category) => {
          const active = isCategoryActive(category);
          const expanded = openDropdown === category.key;
          return (
            <div key={category.key} className="relative">
              <button
                type="button"
                aria-expanded={expanded}
                aria-haspopup="menu"
                onClick={() => setOpenDropdown(expanded ? null : category.key)}
                className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-semibold transition-colors ${
                  active || expanded
                    ? "bg-primary/10 text-primary"
                    : "text-secondary-foreground hover:text-primary hover:bg-primary/5"
                }`}
              >
                <category.icon className="w-3.5 h-3.5" />
                {category.label}
                <ChevronDown className={`w-3.5 h-3.5 transition-transform ${expanded ? "rotate-180" : ""}`} />
              </button>

              {expanded && (
                <div className="absolute top-full left-1/2 -translate-x-1/2 mt-2 w-80 bg-white/95 backdrop-blur-xl border border-white/50 rounded-2xl shadow-xl p-2">
                  {category.tools.map((tool) => (
                    <DropdownToolLink key={tool.href} tool={tool} onNavigate={closeAll} />
                  ))}
                  <Link
                    href={category.href}
                    onClick={closeAll}
                    className="flex items-center justify-between px-3 py-2.5 mt-1 rounded-xl bg-primary/5 text-primary text-sm font-bold hover:bg-primary/10 transition-colors"
                  >
                    {category.viewAllLabel} <ArrowRight className="w-4 h-4" />
                  </Link>
                </div>
              )}
            </div>
          );
        })}

        {simpleLinks.map((link) => (
          <Link
            key={link.href}
            href={link.href}
            aria-current={isActive(link.href) ? "page" : undefined}
            className={`px-3 py-2 rounded-xl text-sm font-semibold transition-colors ${
              isActive(link.href)
                ? "bg-primary/10 text-primary"
                : "text-secondary-foreground hover:text-primary hover:bg-primary/5"
            }`}
          >
            {link.label}
          </Link>
        ))}
      </div>

      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="md:hidden p-2 rounded-xl border border-gray-200 bg-white/60 text-foreground"
        aria-label="Toggle menu"
        aria-expanded={open}
      >
        {open ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
      </button>

      {open && (
        <div className="absolute top-full left-4 right-4 mt-2 md:hidden bg-white/95 backdrop-blur-xl border border-white/50 rounded-2xl shadow-xl p-3 flex flex-col gap-1 max-h-[70vh] overflow-y-auto">
          <Link
            href="/tools"
            onClick={closeAll}
            className={`flex items-center gap-2 px-4 py-3 rounded-xl text-sm font-semibold ${
              isActive("/tools") ? "bg-primary/10 text-primary" : "text-secondary-foreground"
            }`}
          >
            <LayoutGrid className="w-4 h-4" /> All Tools
          </Link>

          {categories.map((category) => (
            <div key={category.key} className="border-t border-gray-100 pt-2 mt-1">
              <Link
                href={category.href}
                onClick={closeAll}
                className="flex items-center gap-2 px-4 py-2 text-xs font-bold uppercase tracking-wide text-secondary-foreground/70 hover:text-primary"
              >
                <category.icon className="w-3.5 h-3.5" /> {category.label} Tools
              </Link>
              {category.tools.slice(0, 4).map((tool) => (
                <Link
                  key={tool.href}
                  href={tool.href}
                  onClick={closeAll}
                  className={`block px-4 py-2.5 rounded-xl text-sm font-semibold ${
                    isActive(tool.href) ? "bg-primary/10 text-primary" : "text-secondary-foreground"
                  }`}
                >
                  {tool.title}
                </Link>
              ))}
              <Link
                href={category.href}
                onClick={closeAll}
                className="flex items-center gap-1 px-4 py-2 text-sm font-bold text-primary"
              >
                {category.viewAllLabel} <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          ))}

          <div className="border-t border-gray-100 pt-2 mt-1">
            {simpleLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={closeAll}
                className={`block px-4 py-2.5 rounded-xl text-sm font-semibold ${
                  isActive(link.href) ? "bg-primary/10 text-primary" : "text-secondary-foreground"
                }`}
              >
                {link.label}
              </Link>
            ))}
          </div>
        </div>
      )}
    </nav>
  );
}
