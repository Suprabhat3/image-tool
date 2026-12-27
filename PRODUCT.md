# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Two audiences, served equally:

- **Everyday people with a quick job.** Non-technical, often on a phone, often in a hurry: shrink a photo under an upload limit for a government or job form, turn a scanned page into a PDF, merge a few documents, convert an iPhone photo. They want one obvious path, plain words, and smart defaults.
- **Office workers and students.** Handle documents daily, mostly on desktop, return often. They merge, split, convert Word/Excel/PowerPoint, batch-process images, and want speed, keyboard efficiency, and advanced controls.

The first screen of every tool must work for the newcomer; depth (advanced options, batch, exact values) is one step away for the regular.

## Product Purpose

Free image and PDF tools that run entirely in the browser. Success: a visitor arriving from search finishes their task on the first try, trusts the result, and comes back or recommends it.

## Positioning

Files are processed on the visitor's own device and never uploaded. No account, no limits, no watermark. This is the mechanism competitors that process on servers cannot truthfully claim.

## Operating Context

- Most visitors arrive from search with a specific intent ("compress image to 100kb", "merge pdf", "jpg to pdf") and land directly on a tool or intent page, not the homepage.
- Common real-world deadlines: form uploads with size limits, sending documents by email, printing, sharing on messaging apps.
- Phones (camera scans, photos in HEIC) and desktops (drag-and-drop, many files) are both first-class.
- Processing happens on the main device, so low-end phones and very large files are real constraints.

## Capabilities and Constraints

- Next.js 16 App Router, React 19, Tailwind CSS 4, pnpm. Client-side processing only (pdf-lib, pdfjs-dist, qpdf as WebAssembly, jspdf, browser-image-compression, @docx-editor.dev/core, @aiden0z/pptx-renderer, xlsx, docx).
- Tools: image editor (crop/resize/compress), batch image processing, format converter, before/after compare, image to PDF, scan to PDF (camera), PDF sign/merge/split/rotate/compress/page numbers/protect/unlock, PDF to JPG/PNG, PDF to Word, Word/Excel/PowerPoint/HTML/Markdown to PDF. Registry: `lib/tools-config.ts`.
- SEO: one page per tool, Image and PDF hub pages, plus intent landing pages for high-volume searches that embed the working tool with presets.
- Open: output quality of some tools needs improvement (a later phase, not part of the UI/UX pass).

## Brand Commitments

- Name: **NothingUploaded**, at nothinguploaded.site. The name lives in one constant (`siteName` in lib/seo.ts).
- Full visual rebrand approved: new logo and identity replace the mint/glass look.
- Voice: plain and reassuring. Short, clear, no hype. Example: "Your file never leaves this device."

## Evidence on Hand

- No testimonials, user counts, ratings, press, or benchmarks exist. Do not fabricate any. Claims must be verifiable from how the product works (on-device, free, no sign-up).

## Product Principles

1. **Task first.** The working tool is above the fold on every tool and intent page; explanation comes after.
2. **Never lose the user's work.** No silent failures, no destructive action without confirmation or undo, errors stay until read.
3. **Prove the privacy promise.** Show, in context, that nothing is uploaded; don't just assert it in a banner.
4. **Simple surface, real depth.** Smart defaults and presets for newcomers; exact values, batch, and keyboard paths for regulars.
5. **Speak the visitor's device.** Copy, gestures, and shortcuts adapt to phone vs desktop and Mac vs Windows.
