---
version: 1
slug: "app-page-tsx"
primary_target: "app/page.tsx"
related_targets: ["components/ToolPageLayout.tsx","app/tools/page.tsx"]
---

# Surface brief: TinyTools site (homepage, hubs, tool pages, intent pages)

Scope: whole-site rebrand. Homepage, hubs and intent pages are Persuade; tool pages are Operate (task above the fold, explanation below). Audience, positioning, voice: see PRODUCT.md.

## Direction contract

THESIS: Your paperwork, handled at your own desk. Every tool is a tabbed folder; every finished file comes back stamped as done on this device. Refuses the category default: a headline over a grid of same-size coloured tool tiles and a giant upload button.

OWN-WORLD: Office stationery at full range, not just cream paper. Ground is file-paper off-white (#f7f3ea). Folders are manila (#e2c27f / #d4ad5f) with index tabs coloured by drawer: Image = ledger green (#2e6b47), PDF = carbon blue (#24508f), utilities = marker yellow (#f2c94c). Ink is near-black (#1d1c1a) for text and primary buttons (label-maker black, white type). Rubber-stamp red (#b3362b) is used only for stamps and destructive actions. Type: Archivo (wide, black weights) for headings and UI, Courier Prime for tab labels, stamps, file names and sizes only. Surfaces: card-stock panels with real 1px rule lines, punched-hole and ruled-ledger details from the world, paper-clip metadata. No glass, no blur blobs, no gradients, no grid backgrounds.

STORY: A visitor understands in one glance that these are free image and PDF tools that never upload files. They believe it because every result carries the "Done · never left this device" stamp, and the page shows where processing happens. They drop a file, get pointed to the right tool, finish, and download.

FIRST VIEWPORT: Homepage. Top: slim ink bar with wordmark, the Image and PDF drawer tabs, and tool search (Ctrl/⌘ K). Left 7/12: a large Archivo heading, "Your paperwork, handled right here. Nothing gets sent away.", with one plain line under it. Right 5/12: a red received-stamp. Below at full width: a stack of manila folders, with the front folder open as the universal drop area ("Drop any file, or choose one"), PDF and Image tabs behind it. The primary action, the Choose a file button (ink black), sits inside the open folder, above the fold at 390px and 1440px. Directly under it is the file cabinet: every tool listed as a labelled index card in its drawer, searchable.

FORM: Stamp & Folder (IMPECCABLE'S PICK; the user chose it over the assigned Wayfinding roll), position 1 on my ordered list, seed:78fce836b4ec36c0. Kept raises: file queues are a ledger whose rows are files, with fixed columns and status updated in place. Destructive actions sit apart in stamp red, outline until focused. In editors the user's file is the subject. Irreversible actions say so first.

Signature interaction: when a task finishes, the result card receives the rubber stamp "DONE · NEVER LEFT THIS DEVICE" with one quick press motion (a scale and settle of about 180ms, static under reduced motion), next to before/after sizes in Courier Prime.

Motion grammar: paper only moves like paper. Folders slide up when opening (transform), the stamp presses, and nothing loops forever.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance

## Unresolved
- Brand name may change later: keep "TinyTools" in one constant (lib/seo.ts siteName).
- Tool output quality is a later phase.
