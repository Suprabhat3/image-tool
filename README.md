# NothingUploaded

Free image and PDF tools that run entirely in the browser. Files are processed on the visitor's own device and never uploaded. No account, no limits, no watermark.

Live at [nothinguploaded.site](https://nothinguploaded.site).

![NothingUploaded preview](public/image-logo.png)

## Tools

**Images**

- **Image editor:** crop, resize and compress to a target size in KB
- **Batch processing:** compress, resize or convert many images, downloaded as a ZIP
- **Format converter:** JPG, PNG and WebP, including iPhone HEIC photos
- **Compare slider:** two versions side by side

**PDFs**

- **Sign PDF:** draw, type or photograph a signature, and add dates or text
- **Merge, split, rotate, reorder, compress and number pages**
- **Convert to PDF:** Word, Excel, PowerPoint, HTML, Markdown and images
- **Scan to PDF:** photograph paper pages with the camera
- **PDF to JPG or PNG:** all pages or some, at 96, 150 or 300 DPI
- **Protect and unlock:** add a password (256-bit AES), or remove one you know
- **PDF to Word:** extracts the text into a `.docx` file

Sign PDF adds a picture of a signature. It does not create certificate-based digital signatures. Unlock PDF does not guess or crack passwords.

The site also works offline once a visitor saves it to their device.

## Getting started

You need Node.js 22.12 or newer and [pnpm](https://pnpm.io).

```bash
pnpm install
pnpm dev
```

Then open [http://localhost:3000](http://localhost:3000).

| Command | What it does |
|---|---|
| `pnpm dev` | Development server |
| `pnpm build` | Production build, then generates the offline service worker (`public/sw.js`) |
| `pnpm start` | Serves the production build |
| `pnpm lint` | ESLint |
| `pnpm test` | Unit tests: PDF operations, passwords, download names, signature placement, tool and landing page registry |
| `pnpm test:e2e` | Browser tests: signing, passwords, PDF to images, offline use, the converters, and every tool on a small phone, with real files |
| `pnpm icons` | Regenerates the app icons |

The browser tests run against the production build, so run `pnpm build` first. They use the Chrome installed on your computer; set `PW_CHANNEL=msedge` to use Edge.

## Tech stack

- Next.js 16 (App Router), React 19, TypeScript and Tailwind CSS 4
- `pdf-lib`, `pdfjs-dist` and `jspdf` for PDFs, and [qpdf](https://github.com/qpdf/qpdf) (WebAssembly) for passwords
- `@docx-editor.dev/core`, `@aiden0z/pptx-renderer`, `xlsx` and `docx` for Office files
- `browser-image-compression`, `react-easy-crop` and `heic2any` for images
- Vitest and Playwright for tests

## Project layout

| Folder | Contents |
|---|---|
| `app/` | Routes: one page per tool, plus landing pages through `app/[intent]` |
| `components/tools/` | The tool screens (a few older ones sit directly in `components/`) |
| `components/ui/` | Shared interface pieces |
| `lib/tools-config.ts` | The tool registry: titles, descriptions, FAQs and SEO text |
| `lib/intents.ts` | Search landing pages that open a tool with settings already applied |
| `utils/` | The file processing itself |
| `worker/`, `scripts/` | Offline service worker and the script that builds it |
| `tests/` | Unit tests, browser tests and generated sample files |

### Adding a tool

1. Add it to `lib/tools-config.ts`. Navigation, search, the hub pages and the sitemap read from there.
2. Create `app/<tool>/page.tsx` and its component in `components/tools/`.
3. Add its label to `CHOICE_LABEL` in `components/site/catalog.ts`. If it should be offered for files dropped on the homepage, add it to `toolsForKind` there too.
4. To give it landing pages, add it to `components/IntentTool.tsx` and `lib/intents.ts`.

`pnpm test` checks that each tool has a page and a label, and that related links work.

Open PDFs with `openPdfDocument` from `utils/pdfThumbnails.ts`, not pdf.js directly. It points pdf.js at the image decoders and character maps in `public/pdfjs`, which `pnpm dev` and `pnpm build` copy from the installed package. Without them, some scans come out blank.

Everything must run in the browser. Don't add a feature that sends a visitor's file to a server.
