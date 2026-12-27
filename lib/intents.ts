/**
 * Intent landing pages.
 *
 * Each entry is a focused page for one high-volume search ("compress image to
 * 100kb", "heic to jpg") that embeds an existing tool with a preset, so the
 * visitor's intent is already applied when the page loads. Pages render at
 * /<slug> through app/[intent]/page.tsx.
 *
 * Rules for adding an entry:
 * - Only promise what the tool does today (check the component and utils/).
 * - Never reuse a slug that already exists as a tool route, and don't add a
 *   page whose search intent is the same as an existing tool page (e.g. "merge
 *   pdf" is served by /pdf-merge); that would split ranking between two
 *   near-identical pages.
 * - Content sections must be specific to this intent: no shared filler.
 * - No invented statistics, ratings, user counts or testimonials.
 */

import type { ToolFaq } from "@/lib/tools-config";
import type {
  ImageEditorPreset,
  FormatConverterPreset,
  BatchPreset,
  ImageToPdfPreset,
  PdfCompressPreset,
  PdfSplitPreset,
  PdfRotatePreset,
  SignPdfPreset,
  PdfToImagesPreset,
} from "@/lib/presets";

export type IntentDrawer = "image" | "pdf";

/** The tool an intent embeds, with the preset type that tool accepts. */
export type IntentToolSpec =
  | { href: "/image-editor"; preset?: ImageEditorPreset }
  | { href: "/format-converter"; preset?: FormatConverterPreset }
  | { href: "/batch-process"; preset?: BatchPreset }
  | { href: "/pdf-converter"; preset?: ImageToPdfPreset }
  | { href: "/pdf-compress"; preset?: PdfCompressPreset }
  | { href: "/pdf-split"; preset?: PdfSplitPreset }
  | { href: "/pdf-rotate"; preset?: PdfRotatePreset }
  | { href: "/sign-pdf"; preset?: SignPdfPreset }
  | { href: "/pdf-to-jpg"; preset?: PdfToImagesPreset }
  | {
      href:
        | "/pdf-merge"
        | "/scan-to-pdf"
        | "/pdf-to-word"
        | "/protect-pdf"
        | "/unlock-pdf"
        | "/docs-to-pdf"
        | "/excel-to-pdf"
        | "/ppt-to-pdf"
        | "/html-to-pdf"
        | "/markdown-to-pdf"
        | "/pdf-page-numbers";
      preset?: undefined;
    };

export type IntentToolHref = IntentToolSpec["href"];

export interface IntentSection {
  heading: string;
  /** Paragraphs. */
  body: string[];
  /** Optional bullet list rendered after the paragraphs. */
  points?: string[];
}

export interface Intent {
  slug: string;
  drawer: IntentDrawer;
  /** Short link text for IntentLinks, e.g. "Compress to 100 KB". */
  label: string;
  tool: IntentToolSpec;
  /** <title> without the site suffix (kept under ~48 chars so the suffixed title stays under 60). */
  title: string;
  /** Meta description, under 155 chars, with the keyword and the on-device benefit. */
  description: string;
  h1: string;
  lede: string;
  howTo: [string, string, string];
  sections: IntentSection[];
  faqs: ToolFaq[];
  keywords: string[];
  /** Slugs of related intents. */
  related: string[];
}

// ---------------------------------------------------------------------------
// Shared, accurate building blocks (used sparingly; most copy is per page)
// ---------------------------------------------------------------------------

const JPEG: ImageEditorPreset["format"] = "image/jpeg";
const PNG: FormatConverterPreset["to"] = "image/png";
const WEBP: FormatConverterPreset["to"] = "image/webp";

/** How-to for the image editor in compress mode with a size target. */
function compressSteps(target: string): [string, string, string] {
  return [
    "Drop your photo here, or choose one from your device. iPhone HEIC photos work too.",
    `The target size is already set to ${target}. Change it if your form asks for a different limit, then apply.`,
    "Check the new size next to the original, then download the smaller photo.",
  ];
}

function convertSteps(from: string, to: string): [string, string, string] {
  return [
    `Drop your ${from} image here, or choose one from your device.`,
    `${to} is already selected as the output format. Start the conversion.`,
    `Download the ${to} file. The original on your device is left unchanged.`,
  ];
}

const SIZE_TIP_FAQ: ToolFaq = {
  q: "Why is my photo still bigger than the target?",
  a: "Compression lowers quality step by step but keeps the same pixel dimensions. A large phone photo can have too much detail to reach a very small target at full size. Use the width and height fields to make the image smaller, then compress again.",
};

// ---------------------------------------------------------------------------
// Image drawer: compress to a size
// ---------------------------------------------------------------------------

const compressIntents: Intent[] = [
  {
    slug: "compress-image-to-20kb",
    drawer: "image",
    label: "Compress to 20 KB",
    tool: { href: "/image-editor", preset: { mode: "compress", targetKB: 20, format: JPEG } },
    title: "Compress Image to 20KB Online, Free",
    description:
      "Compress a photo or signature to under 20 KB for exam and job forms. Free, no sign-up, and the image is processed on your device, never uploaded.",
    h1: "Compress an image to 20 KB",
    lede: "For signature uploads and strict exam forms. Drop the image and it is squeezed toward 20 KB right here on your device.",
    howTo: compressSteps("20 KB"),
    sections: [
      {
        heading: "Where a 20 KB limit usually comes from",
        body: [
          "Very small limits like 10 to 20 KB are common for scanned signatures and thumb impressions on exam, recruitment and scholarship application portals. Some forms also use them for passport-style photos.",
          "These forms often state pixel dimensions as well as a file size. Read both: the size limit is a maximum, and a pixel requirement tells you how large the image should be before you compress it.",
        ],
      },
      {
        heading: "Getting a photo this small without ruining it",
        body: [
          "A full-size phone photo is usually several megabytes, so 20 KB means shrinking it by more than 99%. Quality alone rarely gets there. Reduce the pixel size first, then compress.",
        ],
        points: [
          "Crop tightly. Remove empty background around a signature or face before anything else.",
          "Use a small pixel size. Signatures often need only a few hundred pixels wide; check what your form asks for.",
          "Keep JPEG as the format. It is accepted almost everywhere and compresses photos and scans well.",
          "For a signature, sign in dark ink on plain white paper. Clean contrast survives heavy compression far better than a faint pencil line.",
        ],
      },
    ],
    faqs: [
      SIZE_TIP_FAQ,
      {
        q: "Will the signature still be readable at 20 KB?",
        a: "Usually yes, if the image is cropped close and has dark ink on a light background. Zoom into the result before you download it; if edges look blocky, use a slightly larger pixel size and a target closer to the form's limit.",
      },
      {
        q: "My form says 10 to 20 KB. Can a file be too small?",
        a: "Yes, some portals reject files under a minimum size. If yours gives a range, aim for the middle of it, for example 15 KB.",
      },
      {
        q: "Is my signature uploaded anywhere?",
        a: "No. The image is compressed by your browser on this device. Nothing is sent to a server, which matters for something as sensitive as a signature.",
      },
    ],
    keywords: ["compress image to 20kb", "reduce image size to 20kb", "signature 20kb", "photo under 20kb", "compress jpeg to 20kb"],
    related: ["compress-image-to-50kb", "reduce-photo-size-for-online-form", "crop-image", "resize-image"],
  },
  {
    slug: "compress-image-to-50kb",
    drawer: "image",
    label: "Compress to 50 KB",
    tool: { href: "/image-editor", preset: { mode: "compress", targetKB: 50, format: JPEG } },
    title: "Compress Image to 50KB Online, Free",
    description:
      "Reduce a photo to under 50 KB for application forms and ID uploads. Free and private: the image is compressed on your device and never uploaded.",
    h1: "Compress an image to 50 KB",
    lede: "Shrink a photo under 50 KB for application portals and ID uploads, without sending it anywhere.",
    howTo: compressSteps("50 KB"),
    sections: [
      {
        heading: "What fits in 50 KB",
        body: [
          "50 KB is enough for a clear head-and-shoulders photo or a scanned ID card at a modest size, which is why it is a common limit for profile photos on application portals and government forms.",
          "It is not enough for a full-resolution phone photo. Expect to bring the image down to something like 600 to 1000 pixels on the long side, depending on how much detail it has. Busy backgrounds and fine textures take more space than plain ones.",
        ],
      },
      {
        heading: "Before you compress",
        body: [],
        points: [
          "Crop to what the form wants to see: a face, a document, a signature. Every pixel you remove is space saved.",
          "If the form lists pixel dimensions, enter them in the width and height fields first.",
          "Shoot in good light. Grainy, low-light photos contain noise that compresses badly.",
        ],
      },
    ],
    faqs: [
      SIZE_TIP_FAQ,
      {
        q: "Is 50 KB the same as 0.05 MB?",
        a: "Roughly. Some sites count 1 KB as 1000 bytes and others as 1024 bytes, so 50 KB can mean 50,000 or 51,200 bytes. Aiming a little under the limit, such as 45 KB, avoids being rejected by a strict portal.",
      },
      {
        q: "Should I use JPEG or PNG for a 50 KB photo?",
        a: "JPEG. PNG is lossless, so a photo saved as PNG is usually far larger than the same photo as JPEG, and most forms accept JPEG.",
      },
      {
        q: "Does the photo leave my device?",
        a: "No. Compression runs in your browser on this device and the file is never uploaded.",
      },
    ],
    keywords: ["compress image to 50kb", "reduce photo size to 50kb", "image under 50kb", "compress jpg to 50kb", "resize photo 50kb"],
    related: ["compress-image-to-20kb", "compress-image-to-100kb", "resize-photo-for-passport", "reduce-photo-size-for-online-form"],
  },
  {
    slug: "compress-image-to-100kb",
    drawer: "image",
    label: "Compress to 100 KB",
    tool: { href: "/image-editor", preset: { mode: "compress", targetKB: 100, format: JPEG } },
    title: "Compress Image to 100KB Online, Free",
    description:
      "Compress JPG, PNG or HEIC photos to under 100 KB in seconds. Free, no sign-up, and your image is processed on your device, never uploaded.",
    h1: "Compress an image to 100 KB",
    lede: "The most common upload limit on forms and job sites. Drop your photo and it is brought under 100 KB on this device.",
    howTo: compressSteps("100 KB"),
    sections: [
      {
        heading: "Why so many forms ask for under 100 KB",
        body: [
          "Application portals, job boards and university systems store thousands of photos and documents, so they cap each upload. 100 KB is a popular choice because it keeps a face or a one-page scan clear while staying small.",
          "At 100 KB a photo can usually stay around 1000 to 1500 pixels on the long side, which is plenty for a profile photo or a readable document page.",
        ],
      },
      {
        heading: "Keep it sharp at 100 KB",
        body: [],
        points: [
          "Start from the original photo, not a screenshot of it. Screenshots add blur and sometimes a larger file.",
          "Crop away borders and background first so the size budget goes to what matters.",
          "If text in a scan looks soft, try a slightly smaller pixel size with higher quality rather than a large image at low quality.",
          "Compare the before and after preview at full zoom before you download.",
        ],
      },
    ],
    faqs: [
      SIZE_TIP_FAQ,
      {
        q: "Can I compress a PNG to 100 KB?",
        a: "Yes. For photos, saving as JPEG gets under 100 KB most easily. If you need transparency, choose WebP, which keeps transparency and is usually much smaller than PNG.",
      },
      {
        q: "Will compressing change the photo's dimensions?",
        a: "Not unless you ask it to. Compression lowers the quality setting and keeps the width and height. Change the dimensions yourself only if the size target can't be reached.",
      },
      {
        q: "Is it safe for ID photos and documents?",
        a: "Yes. Nothing is uploaded: the photo is compressed in your browser and stays on this device.",
      },
    ],
    keywords: ["compress image to 100kb", "reduce image size to 100kb", "photo under 100kb", "compress jpg to 100kb", "image size reducer 100kb"],
    related: ["compress-image-to-50kb", "compress-image-to-200kb", "reduce-photo-size-for-online-form", "compress-jpeg"],
  },
  {
    slug: "compress-image-to-200kb",
    drawer: "image",
    label: "Compress to 200 KB",
    tool: { href: "/image-editor", preset: { mode: "compress", targetKB: 200, format: JPEG } },
    title: "Compress Image to 200KB Online, Free",
    description:
      "Reduce photo size to under 200 KB for forms, email and websites. Free with no sign-up, processed on your device so the image is never uploaded.",
    h1: "Compress an image to 200 KB",
    lede: "Room for a detailed photo at a sensible size. Drop it in and it comes back under 200 KB, made on this device.",
    howTo: compressSteps("200 KB"),
    sections: [
      {
        heading: "When 200 KB is the right size",
        body: [
          "200 KB keeps a photo detailed enough to view full screen on a laptop while staying light enough to email several at once or upload over a slow connection.",
          "It is a common cap on visa and travel forms, rental and insurance portals, and website content systems that limit image uploads.",
        ],
      },
      {
        heading: "Photo, scan or screenshot: what to expect",
        body: [],
        points: [
          "Photos: usually reach 200 KB at their full size or close to it, with little visible change.",
          "Document scans: text stays crisp at this size. Crop off the dark edges around the page first.",
          "Screenshots with lots of flat colour: these can be large as JPEG; WebP often makes them much smaller.",
        ],
      },
    ],
    faqs: [
      SIZE_TIP_FAQ,
      {
        q: "Will people notice the compression?",
        a: "At 200 KB most photos look the same as the original at normal viewing sizes. Use the before and after preview to check fine detail like hair or text.",
      },
      {
        q: "Can I compress several photos to 200 KB at once?",
        a: "This page handles one photo with an exact size target. For many photos at once, use Batch Processing, which applies the same quality and size settings to every image and downloads a ZIP.",
      },
      {
        q: "Are my photos uploaded?",
        a: "No. The photo is compressed in your browser on this device and never sent to a server.",
      },
    ],
    keywords: ["compress image to 200kb", "reduce photo size to 200kb", "image under 200kb", "compress jpeg 200kb"],
    related: ["compress-image-to-100kb", "compress-image-to-500kb", "compress-jpeg", "resize-image"],
  },
  {
    slug: "compress-image-to-500kb",
    drawer: "image",
    label: "Compress to 500 KB",
    tool: { href: "/image-editor", preset: { mode: "compress", targetKB: 500, format: JPEG } },
    title: "Compress Image to 500KB Online, Free",
    description:
      "Compress large photos to under 500 KB with no visible quality loss in most cases. Free, no sign-up, and processed on your device, never uploaded.",
    h1: "Compress an image to 500 KB",
    lede: "Make a big phone or camera photo light enough for websites, listings and email, without sending it anywhere.",
    howTo: compressSteps("500 KB"),
    sections: [
      {
        heading: "Good uses for a 500 KB image",
        body: [
          "500 KB is a comfortable size for a full-width image on a website, a product or property listing, or a photo you want to email at good quality. It keeps the full resolution of most phone photos.",
          "If the image is going on your own website, smaller is faster: consider WebP, which is usually smaller than JPEG at the same visual quality and works in all current major browsers.",
        ],
      },
      {
        heading: "Why a 4 MB photo can drop to 500 KB and look the same",
        body: [
          "Phone cameras save photos at a high quality setting so nothing is lost before editing. Much of that data describes detail your eye can't see at normal viewing sizes. Re-saving at a sensible quality removes it, which is why the result often looks identical side by side.",
        ],
      },
    ],
    faqs: [
      {
        q: "Will my photo lose resolution?",
        a: "No. Compression keeps the original width and height and only lowers the quality setting until the file fits.",
      },
      {
        q: "Does it keep the photo's location and camera data?",
        a: "No. The re-saved image doesn't carry over the original's EXIF metadata, such as GPS location, which is useful before posting photos publicly.",
      },
      {
        q: "Is anything uploaded?",
        a: "No. Everything happens in your browser on this device.",
      },
    ],
    keywords: ["compress image to 500kb", "reduce image size to 500kb", "photo under 500kb", "compress jpg 500kb"],
    related: ["compress-image-to-200kb", "compress-image-to-1mb", "jpg-to-webp", "resize-image"],
  },
  {
    slug: "compress-image-to-1mb",
    drawer: "image",
    label: "Compress to 1 MB",
    tool: { href: "/image-editor", preset: { mode: "compress", targetKB: 1000, format: JPEG } },
    title: "Compress Image to 1MB Online, Free",
    description:
      "Shrink a large photo to under 1 MB for upload limits and email. Free, no sign-up, full resolution kept, and processed on your device, never uploaded.",
    h1: "Compress an image to 1 MB",
    lede: "Fit a large photo under a 1 MB upload cap at full resolution. It is compressed right here on your device.",
    howTo: compressSteps("1 MB (1000 KB)"),
    sections: [
      {
        heading: "Why the target is 1000 KB, not 1024",
        body: [
          "Sites disagree on what 1 MB means: some count 1,000,000 bytes and others 1,048,576. Setting the target to 1000 KB keeps the file under the limit either way.",
        ],
      },
      {
        heading: "Where 1 MB limits show up",
        body: [
          "Marketplace listings, insurance and warranty claims, school portals and support forms often cap each image at 1 MB. At this size most phone photos keep their full resolution and look unchanged, so it is a safe choice when you just need the file to be accepted.",
          "If you are sending many photos by email, the total matters more than each file. Compressing each to 1 MB or less keeps a set of photos under typical attachment limits.",
        ],
      },
    ],
    faqs: [
      {
        q: "My photo is already under 1 MB. What happens?",
        a: "It is left as it is or re-saved slightly smaller. Nothing is enlarged.",
      },
      {
        q: "Can I convert an iPhone HEIC photo and compress it at the same time?",
        a: "Yes. Drop the HEIC photo and it is converted to JPEG on your device as it loads, then compressed to the target.",
      },
      {
        q: "Is my photo sent to a server?",
        a: "No. Compression runs in your browser and the photo stays on this device.",
      },
    ],
    keywords: ["compress image to 1mb", "reduce image size to 1mb", "photo under 1mb", "compress jpg to 1mb", "image compressor 1mb"],
    related: ["compress-image-to-500kb", "compress-jpeg", "heic-to-jpg", "compress-pdf-to-1mb"],
  },
  {
    slug: "compress-jpeg",
    drawer: "image",
    label: "Compress JPEG",
    tool: { href: "/image-editor", preset: { mode: "compress", format: JPEG } },
    title: "Compress JPEG Online, Free and Private",
    description:
      "Compress JPEG and JPG photos with a live before and after preview. Free, no sign-up, and every photo is processed on your device, never uploaded.",
    h1: "Compress JPEG photos",
    lede: "Make JPG files smaller while keeping them looking right. Compare before and after, then download. Nothing is uploaded.",
    howTo: [
      "Drop a JPG or JPEG photo here, or choose one from your device.",
      "Set the target size or quality. JPEG output is already selected.",
      "Compare the before and after preview and download the smaller JPEG.",
    ],
    sections: [
      {
        heading: "How JPEG compression works",
        body: [
          "JPEG is a lossy format: it saves space by discarding detail that is hard to see, such as tiny colour variations. A quality setting controls how much is discarded. Higher quality means a bigger file.",
          "Most cameras save at a very high quality. Lowering it moderately usually cuts the file size dramatically with no difference you can see at normal viewing size.",
        ],
      },
      {
        heading: "Avoid compressing the same JPEG again and again",
        body: [
          "Every time a JPEG is re-saved, a little more detail is lost. Keep your original, and compress from it each time you need a smaller copy rather than compressing an already compressed file.",
          "Signs you have gone too far: blocky squares in smooth areas like sky, and ringing or halos around sharp edges and text.",
        ],
      },
    ],
    faqs: [
      {
        q: "Is JPG the same as JPEG?",
        a: "Yes. They are the same format; .jpg is just the shorter file extension.",
      },
      {
        q: "What quality setting should I use?",
        a: "Start around 70 to 80% for photos. If you have a size limit, set the target size instead and let the tool find the quality for you.",
      },
      {
        q: "Does compression remove photo metadata?",
        a: "Yes. The compressed file doesn't keep the original's EXIF data, such as camera model and GPS location.",
      },
      {
        q: "Are my photos uploaded?",
        a: "No. Compression runs in your browser on this device.",
      },
    ],
    keywords: ["compress jpeg", "compress jpg", "jpeg compressor", "reduce jpg file size", "jpg compressor online free"],
    related: ["compress-png", "compress-image-to-100kb", "compress-image-to-500kb", "jpg-to-webp"],
  },
  {
    slug: "compress-png",
    drawer: "image",
    label: "Compress PNG",
    tool: { href: "/image-editor", preset: { mode: "compress", format: WEBP } },
    title: "Compress PNG Online, Free and Private",
    description:
      "Make PNG images smaller, keeping transparency with WebP or switching photos to JPEG. Free, no sign-up, processed on your device and never uploaded.",
    h1: "Compress PNG images",
    lede: "PNG files are lossless, so the real savings come from the format you save to. We start you on WebP, which keeps transparency and is usually far smaller.",
    howTo: [
      "Drop a PNG image here, or choose one from your device.",
      "WebP is preselected because it keeps transparency. Switch to JPEG for photos without transparency, or keep PNG if you must.",
      "Compare the sizes and download the smaller file.",
    ],
    sections: [
      {
        heading: "Why PNGs are hard to shrink",
        body: [
          "PNG is lossless: it stores every pixel exactly. There is no quality setting to turn down, so re-saving a PNG as PNG often saves little or nothing. If re-saving would make your file bigger, the tool keeps the original.",
          "The big savings come from changing format. Which one depends on what the image is.",
        ],
      },
      {
        heading: "Pick the right format for your PNG",
        body: [],
        points: [
          "Logo, icon or cut-out with a transparent background: WebP. It keeps transparency and is typically much smaller than PNG.",
          "Photo saved as PNG (common with screenshots of photos and some phone edits): JPEG. Photos are what JPEG is built for, and the file will shrink a lot.",
          "A site or app that only accepts PNG: keep PNG, and reduce the pixel dimensions instead. Fewer pixels is the main way to make a PNG smaller.",
        ],
      },
    ],
    faqs: [
      {
        q: "Will converting to JPEG lose my transparent background?",
        a: "Yes. JPEG has no transparency, so transparent areas become white. Use WebP if you need to keep transparency.",
      },
      {
        q: "Can every website display WebP?",
        a: "All current major browsers display WebP. Some older software and a few upload forms still reject it; if yours does, use PNG or JPEG.",
      },
      {
        q: "Is my image uploaded?",
        a: "No. It is processed in your browser and stays on this device.",
      },
    ],
    keywords: ["compress png", "png compressor", "reduce png file size", "compress png online free", "shrink png"],
    related: ["png-to-webp", "png-to-jpg", "compress-jpeg", "compress-image-to-100kb"],
  },
  {
    slug: "reduce-photo-size-for-online-form",
    drawer: "image",
    label: "Photo for an online form",
    tool: { href: "/image-editor", preset: { mode: "compress", targetKB: 200, format: JPEG } },
    title: "Reduce Photo Size for Online Forms, Free",
    description:
      "Get a photo under the upload limit for job, exam, visa and government forms. Set the size in KB, free with no sign-up, processed on your device.",
    h1: "Reduce photo size for an online form",
    lede: "Form says your photo is too big? Set the limit it asks for, and get a file it will accept. The photo never leaves this device.",
    howTo: [
      "Drop the photo here, or choose one. Phone photos, including iPhone HEIC, are fine.",
      "Set the target to your form's limit (it starts at 200 KB). If the form lists pixel dimensions, enter them too.",
      "Download the photo and upload it to your form.",
    ],
    sections: [
      {
        heading: "Read the form's photo rules first",
        body: [
          "Most upload errors come from one of four rules. Find them in the form's instructions before you start, so you only need to do this once.",
        ],
        points: [
          "Maximum file size, in KB or MB. Some forms also have a minimum.",
          "File format, usually JPG or JPEG. Some forms reject PNG, WebP and HEIC.",
          "Pixel dimensions, such as 600 × 600, or an aspect ratio such as square.",
          "Content rules, like background colour or face position. These are about the photo itself; a resizing tool can't fix them, so retake the photo if needed.",
        ],
      },
      {
        heading: "Common reasons a photo is still rejected",
        body: [],
        points: [
          "The file is .heic or .png and the form wants JPG: download the result as JPEG.",
          "The size is right at the limit: forms that count 1 KB as 1000 bytes may see your file as slightly too big. Aim 5 to 10% under.",
          "Wrong shape: if the form wants a square photo, crop to 1:1 before compressing.",
          "Too small: some forms set a minimum size or minimum pixel dimensions, too.",
        ],
      },
    ],
    faqs: [
      {
        q: "What size do online forms usually accept?",
        a: "It varies by form. Limits from 20 KB to 1 MB are all common, with 50 KB, 100 KB and 200 KB appearing often. Always use the number in your form's instructions.",
      },
      {
        q: "How do I make my photo a JPG?",
        a: "Choose JPEG as the output format before you download. HEIC photos from iPhones are converted to JPEG automatically when you drop them in.",
      },
      SIZE_TIP_FAQ,
      {
        q: "Is it safe to use for ID and passport photos?",
        a: "Yes. The photo is processed in your browser on this device and never uploaded to us or anyone else.",
      },
    ],
    keywords: ["reduce photo size for online form", "photo size reducer for form", "resize photo for application form", "reduce image kb for upload"],
    related: ["compress-image-to-50kb", "compress-image-to-100kb", "resize-photo-for-passport", "heic-to-jpg"],
  },
];

// ---------------------------------------------------------------------------
// Image drawer: resize and crop
// ---------------------------------------------------------------------------

const sizeIntents: Intent[] = [
  {
    slug: "resize-image",
    drawer: "image",
    label: "Resize an image",
    tool: { href: "/image-editor", preset: { mode: "resize" } },
    title: "Resize Image Online to Exact Pixels, Free",
    description:
      "Resize an image to exact pixel dimensions, keeping the aspect ratio or not. Free, no sign-up, and the image is processed on your device, never uploaded.",
    h1: "Resize an image",
    lede: "Set the exact width and height in pixels and download. Your image is resized on this device and never uploaded.",
    howTo: [
      "Drop your image here, or choose one from your device.",
      "Type the width and height you need. Lock the aspect ratio to avoid stretching.",
      "Apply and download the resized image.",
    ],
    sections: [
      {
        heading: "Resizing versus compressing",
        body: [
          "Resizing changes the number of pixels: a 4000 × 3000 photo resized to 1200 × 900 has fewer pixels, so it is smaller in both dimensions and in file size.",
          "Compressing keeps the pixels and lowers the quality setting. If you need specific dimensions, resize. If you only need a smaller file, compress. For very small file limits you often need both.",
        ],
      },
      {
        heading: "Common sizes",
        body: [],
        points: [
          "Full HD screen or presentation: 1920 × 1080 (16:9).",
          "Website hero or blog header: 1600 to 2000 pixels wide is usually plenty.",
          "Social share preview (Open Graph): 1200 × 630.",
          "Profile photos: square, such as 400 × 400 or 800 × 800.",
        ],
      },
      {
        heading: "Making an image bigger",
        body: [
          "You can enter dimensions larger than the original, but the extra pixels are interpolated from the existing ones, so the image will look softer, not more detailed. Start from the largest original you have.",
        ],
      },
    ],
    faqs: [
      {
        q: "How do I resize without stretching the image?",
        a: "Keep the aspect ratio locked. If you enter a width and height with a different shape than the original, you choose how it fits: crop to the new shape, fit the whole image inside with borders, or stretch it.",
      },
      {
        q: "Can I resize to an exact size like 600 × 600?",
        a: "Yes. Enter both values and the output is exactly that many pixels.",
      },
      {
        q: "Can I resize many images at once?",
        a: "Yes, with Batch Processing, which scales every image so its longest side fits a maximum you set and downloads a ZIP.",
      },
      {
        q: "Is my image uploaded?",
        a: "No. Resizing happens in your browser on this device.",
      },
    ],
    keywords: ["resize image", "resize image online", "change image size in pixels", "image resizer free", "resize photo"],
    related: ["crop-image", "make-image-square", "resize-image-for-instagram", "compress-image-to-100kb"],
  },
  {
    slug: "resize-photo-for-passport",
    drawer: "image",
    label: "Passport photo size",
    tool: {
      href: "/image-editor",
      preset: { mode: "crop", width: 600, height: 600, aspect: 1, format: JPEG, targetKB: 200 },
    },
    title: "Resize Photo for Passport (600×600), Free",
    description:
      "Crop and resize a photo to 600 × 600 px JPEG for passport and visa forms. Free, no sign-up, processed on your device so your photo is never uploaded.",
    h1: "Resize a photo for a passport or visa form",
    lede: "Set up for a square 600 × 600 pixel JPEG under 200 KB. Change the numbers if your form asks for something else. Your photo stays on this device.",
    howTo: [
      "Drop a photo taken against a plain, light background.",
      "Move and zoom the square crop so your head and shoulders sit in the centre. The output is already set to 600 × 600 px JPEG.",
      "Apply, check the result, and download it for your application.",
    ],
    sections: [
      {
        heading: "Check your country's exact requirements",
        body: [
          "Digital photo rules differ by country and by form, and they change. Two examples: the US visa application (DS-160) asks for a square JPEG between 600 × 600 and 1200 × 1200 pixels and no larger than 240 KB, while the UK's online passport service asks for a photo at least 600 pixels wide and 750 pixels tall.",
          "Always check the official guidance for your application and enter its numbers in the width, height and size fields.",
        ],
      },
      {
        heading: "What this tool does and doesn't do",
        body: [
          "It crops, resizes and compresses your photo to the dimensions and file size you set. It doesn't check your face position, change the background, or approve the photo; those rules depend on how the photo was taken.",
        ],
        points: [
          "Use a plain white or light grey wall and even light on your face.",
          "Face the camera with a neutral expression; remove glasses if your country requires it.",
          "Have someone else take the photo from about arm's length or further, at eye level, to avoid distortion.",
        ],
      },
    ],
    faqs: [
      {
        q: "What size is a digital passport photo in pixels?",
        a: "It depends on the country. 600 × 600 pixels is a common minimum for square photos, such as for US visas; the UK asks for at least 600 × 750. Check your official guidance.",
      },
      {
        q: "Can I make a 2 × 2 inch photo for printing?",
        a: "A 2 × 2 inch print at 300 dots per inch needs 600 × 600 pixels, which is what this page is set to. Print it at 2 × 2 inches on photo paper.",
      },
      {
        q: "My form wants the photo under 240 KB. Is 200 KB OK?",
        a: "Yes. 200 KB is under that limit with a margin, which helps with portals that count kilobytes differently.",
      },
      {
        q: "Is my passport photo uploaded to your server?",
        a: "No. The photo is cropped and resized in your browser on this device and never uploaded.",
      },
    ],
    keywords: ["passport photo size", "resize photo for passport", "600x600 photo", "passport size photo online", "visa photo resize"],
    related: ["make-image-square", "reduce-photo-size-for-online-form", "compress-image-to-50kb", "crop-image"],
  },
  {
    slug: "resize-image-for-instagram",
    drawer: "image",
    label: "Instagram size",
    tool: { href: "/image-editor", preset: { mode: "crop", width: 1080, height: 1350, aspect: 4 / 5, format: JPEG } },
    title: "Resize Image for Instagram, Free and Private",
    description:
      "Crop and resize photos to Instagram sizes: 1080 × 1350 portrait, square or story. Free, no sign-up, processed on your device and never uploaded.",
    h1: "Resize an image for Instagram",
    lede: "Set up for a 1080 × 1350 portrait post, the shape that takes up the most room in the feed. Pick another size below if you need it.",
    howTo: [
      "Drop your photo here, or choose one from your device.",
      "Position the 4:5 crop. For a square post or a story, type one of the sizes listed below instead.",
      "Apply and download, then post it from your phone or computer.",
    ],
    sections: [
      {
        heading: "Instagram image sizes",
        body: [
          "Instagram displays images at 1080 pixels wide. Uploading at exactly that width means Instagram does less resizing of its own.",
        ],
        points: [
          "Portrait post: 1080 × 1350 (4:5). The tallest shape allowed in the feed.",
          "Square post: 1080 × 1080 (1:1).",
          "Landscape post: 1080 × 566 (1.91:1).",
          "Story or Reel cover: 1080 × 1920 (9:16).",
        ],
      },
      {
        heading: "Cropping tips",
        body: [
          "The profile grid shows a cropped preview of each post, so keep faces and key details away from the very top and bottom edges of portrait images.",
          "For stories, leave space at the top and bottom where Instagram places your name and the reply bar.",
        ],
      },
    ],
    faqs: [
      {
        q: "Why does Instagram crop my photo?",
        a: "Feed posts must be between 1.91:1 landscape and 4:5 portrait. Taller or wider images are cropped. Cropping it yourself first lets you choose what stays in frame.",
      },
      {
        q: "Should I upload larger than 1080 pixels?",
        a: "You can, but Instagram scales it down to 1080 wide. Uploading at 1080 gives you control over how it looks.",
      },
      {
        q: "Is my photo uploaded here before I post it?",
        a: "No. It is cropped and resized on this device. It only goes to Instagram when you post it.",
      },
    ],
    keywords: ["resize image for instagram", "instagram photo size", "1080x1350", "instagram post size", "crop photo for instagram"],
    related: ["make-image-square", "crop-image", "resize-image", "heic-to-jpg"],
  },
  {
    slug: "crop-image",
    drawer: "image",
    label: "Crop an image",
    tool: { href: "/image-editor", preset: { mode: "crop" } },
    title: "Crop Image Online, Free and Private",
    description:
      "Crop photos to any shape or a preset ratio like 1:1, 4:5 or 16:9. Free, no sign-up, and the image is processed on your device, never uploaded.",
    h1: "Crop an image",
    lede: "Drag to frame, pick a ratio, download. Your photo is cropped on this device and never uploaded.",
    howTo: [
      "Drop your image here, or choose one from your device.",
      "Pick a ratio (Original, 1:1, 4:5, 16:9 and more) or type exact pixels, then drag and zoom to frame.",
      "Apply and download the cropped image.",
    ],
    sections: [
      {
        heading: "Which aspect ratio to choose",
        body: [],
        points: [
          "1:1 square: profile photos, marketplace listings, Instagram square posts.",
          "4:5 portrait: Instagram and Facebook feed posts.",
          "16:9 widescreen: presentations, YouTube thumbnails, laptop wallpapers.",
          "3:2 and 4:3: the native shape of most cameras and phones, good for prints.",
          "1200 × 630 (Open Graph): link previews on social media and messaging apps.",
        ],
      },
      {
        heading: "When nothing can be cut off",
        body: [
          "Cropping always removes something. If the whole picture has to stay, use Resize instead: enter the width and height you need and, when the shape differs from your image, choose Fit inside to add plain borders (white for JPEG, transparent for PNG and WebP). Stretch to fill also keeps everything but distorts the image, so save it for things like plain backgrounds.",
        ],
      },
    ],
    faqs: [
      {
        q: "Does cropping reduce quality?",
        a: "No. Cropping removes pixels from the edges; the pixels you keep are unchanged. The file only gets smaller.",
      },
      {
        q: "Can I crop to exact pixel dimensions?",
        a: "Yes. Type the width and height and the crop frame takes that shape; the output is exactly that size.",
      },
      {
        q: "Is my image uploaded?",
        a: "No. Cropping happens in your browser on this device.",
      },
    ],
    keywords: ["crop image", "crop photo online", "image cropper free", "crop picture", "crop image to ratio"],
    related: ["make-image-square", "resize-image", "resize-image-for-instagram", "resize-photo-for-passport"],
  },
  {
    slug: "make-image-square",
    drawer: "image",
    label: "Make an image square",
    tool: { href: "/image-editor", preset: { mode: "crop", aspect: 1 } },
    title: "Make an Image Square Online, Free",
    description:
      "Make any photo square by cropping it or adding borders, for profile pictures and listings. Free, no sign-up, processed on your device, never uploaded.",
    h1: "Make an image square",
    lede: "The square crop is ready: frame your photo and download. Need the whole picture kept? Add plain borders instead, as explained below.",
    howTo: [
      "Drop your image here, or choose one from your device.",
      "Drag and zoom inside the square frame. To keep the whole image instead, choose Resize, enter the same width and height, and pick Fit inside.",
      "Apply and download the square image.",
    ],
    sections: [
      {
        heading: "Crop it or pad it?",
        body: [
          "Cropping keeps the image edge to edge but removes the sides (for a landscape photo) or the top and bottom (for a portrait one). It is best for faces and products.",
          "Fit inside keeps everything and adds plain space around the image instead: white for JPEG, transparent for PNG and WebP. It is best for logos, artwork, screenshots and group photos where nobody should be cut out. You'll find it under Resize once you enter a square size, such as 1080 × 1080.",
        ],
      },
      {
        heading: "Where square images are expected",
        body: [],
        points: [
          "Profile pictures on most social networks, chat apps and work tools, which often display them as circles. Keep the face centred.",
          "Online marketplace and shop listings, where square thumbnails line up in a grid.",
          "App icons and favicons, which start from a square source.",
        ],
      },
    ],
    faqs: [
      {
        q: "Can I set an exact square size like 1000 × 1000?",
        a: "Yes. Type the same number in width and height and the output will be exactly that size.",
      },
      {
        q: "My profile picture shows as a circle. What should I do?",
        a: "Make it square with the face in the middle and some space around it, so the circular mask doesn't clip the top of the head.",
      },
      {
        q: "Is my photo uploaded?",
        a: "No. It is processed in your browser on this device.",
      },
    ],
    keywords: ["make image square", "square photo", "crop image square", "make picture square without cropping", "square image maker"],
    related: ["crop-image", "resize-photo-for-passport", "resize-image-for-instagram", "resize-image"],
  },
];

// ---------------------------------------------------------------------------
// Image drawer: convert formats
// ---------------------------------------------------------------------------

const convertIntents: Intent[] = [
  {
    slug: "heic-to-jpg",
    drawer: "image",
    label: "HEIC to JPG",
    tool: { href: "/format-converter", preset: { from: "HEIC", to: "image/jpeg" } },
    title: "HEIC to JPG Converter, Free and Private",
    description:
      "Convert iPhone HEIC photos to JPG that open anywhere. Free, no sign-up, and your photos are converted on your device, never uploaded to a server.",
    h1: "Convert HEIC to JPG",
    lede: "Turn iPhone photos into JPGs that Windows, websites and forms accept. Converted on this device; your photos are never uploaded.",
    howTo: convertSteps("HEIC", "JPG"),
    sections: [
      {
        heading: "What is a HEIC file?",
        body: [
          "HEIC (High Efficiency Image Container) is the format iPhones and iPads use for photos by default. It stores a photo in roughly half the space of a JPEG at similar quality, which is good for phone storage.",
          "The catch is compatibility: many Windows apps, older software, and website upload forms don't accept HEIC. JPG works almost everywhere.",
        ],
      },
      {
        heading: "Stop your iPhone saving HEIC",
        body: [
          "If you often need JPGs, change the camera setting: open Settings, tap Camera, then Formats, and choose Most Compatible. New photos are then saved as JPG. Photos you've already taken stay in HEIC.",
          "When you share or email photos from an iPhone, iOS often converts them to JPG automatically. Files copied over a cable or through some cloud apps usually stay HEIC.",
        ],
      },
    ],
    faqs: [
      {
        q: "Does converting HEIC to JPG lose quality?",
        a: "Very little. The photo is saved as a high-quality JPEG. The JPG file will usually be larger than the HEIC, because JPEG is a less efficient format.",
      },
      {
        q: "Are Live Photos supported?",
        a: "The still photo is converted. The short video part of a Live Photo isn't included in the JPG.",
      },
      {
        q: "Does it keep the photo's location data?",
        a: "No. The converted JPG doesn't carry over the original's metadata, such as GPS location, which is useful before sharing.",
      },
      {
        q: "Are my photos uploaded?",
        a: "No. The conversion runs in your browser on this device.",
      },
    ],
    keywords: ["heic to jpg", "heic to jpeg", "convert heic to jpg", "iphone photo to jpg", "heic converter free"],
    related: ["heic-to-pdf", "compress-image-to-100kb", "png-to-jpg", "reduce-photo-size-for-online-form"],
  },
  {
    slug: "png-to-jpg",
    drawer: "image",
    label: "PNG to JPG",
    tool: { href: "/format-converter", preset: { from: "PNG", to: "image/jpeg" } },
    title: "PNG to JPG Converter, Free and Private",
    description:
      "Convert PNG images to JPG for smaller files and wider compatibility. Free, no sign-up, and converted on your device, never uploaded to a server.",
    h1: "Convert PNG to JPG",
    lede: "Turn a PNG into a smaller JPG that every form and app accepts. Converted on this device.",
    howTo: convertSteps("PNG", "JPG"),
    sections: [
      {
        heading: "When PNG to JPG makes sense",
        body: [
          "PNG is lossless, which is ideal for screenshots, logos and graphics but wasteful for photos. A photo saved as PNG is often several times larger than the same photo as JPG.",
          "Convert to JPG when the image is a photo, when a form only accepts JPG, or when you need a smaller file to email or upload.",
        ],
      },
      {
        heading: "What happens to transparency",
        body: [
          "JPG has no transparency. Transparent areas of your PNG become white in the JPG. If you need to keep a transparent background, convert to WebP instead, or keep the PNG.",
        ],
      },
    ],
    faqs: [
      {
        q: "Will the JPG be smaller than the PNG?",
        a: "For photos, almost always, often by a lot. For simple graphics with flat colours and sharp edges, the difference is smaller and PNG may look crisper.",
      },
      {
        q: "Will text in a screenshot stay sharp?",
        a: "Mostly, but JPEG can add faint smudges around sharp text. For screenshots full of text, PNG or WebP keeps edges cleaner.",
      },
      {
        q: "Is my image uploaded?",
        a: "No. The conversion runs in your browser on this device.",
      },
    ],
    keywords: ["png to jpg", "png to jpeg", "convert png to jpg", "png to jpg converter free"],
    related: ["jpg-to-png", "png-to-webp", "compress-png", "heic-to-jpg"],
  },
  {
    slug: "jpg-to-png",
    drawer: "image",
    label: "JPG to PNG",
    tool: { href: "/format-converter", preset: { from: "JPG", to: PNG } },
    title: "JPG to PNG Converter, Free and Private",
    description:
      "Convert JPG images to lossless PNG for editing or apps that require PNG. Free, no sign-up, and converted on your device, never uploaded.",
    h1: "Convert JPG to PNG",
    lede: "Save a JPG as a PNG when an app or form asks for it, or before you edit. Converted on this device.",
    howTo: convertSteps("JPG", "PNG"),
    sections: [
      {
        heading: "What converting to PNG does, and doesn't do",
        body: [
          "PNG stores every pixel exactly, so further editing and saving won't add new compression damage. That makes PNG a good working format if you plan to edit the image several times.",
          "It can't restore detail the JPG already lost, and it won't add a transparent background on its own. The PNG will usually be larger than the JPG.",
        ],
      },
      {
        heading: "Good reasons to convert",
        body: [],
        points: [
          "A website, app or print service only accepts PNG.",
          "You are going to edit the image repeatedly and want to avoid extra quality loss each time you save.",
          "You plan to remove the background in another app, and need a format that can store transparency.",
        ],
      },
    ],
    faqs: [
      {
        q: "Why is my PNG bigger than the JPG?",
        a: "PNG is lossless, so it stores more data. That's expected. If size matters, keep the JPG or try WebP.",
      },
      {
        q: "Does it make the background transparent?",
        a: "No. The image keeps its existing background. PNG can store transparency, but removing a background is a separate editing step.",
      },
      {
        q: "Is my image uploaded?",
        a: "No. Everything happens in your browser on this device.",
      },
    ],
    keywords: ["jpg to png", "jpeg to png", "convert jpg to png", "jpg to png converter free"],
    related: ["png-to-jpg", "jpg-to-webp", "webp-to-png", "compress-png"],
  },
  {
    slug: "webp-to-jpg",
    drawer: "image",
    label: "WebP to JPG",
    tool: { href: "/format-converter", preset: { from: "WebP", to: "image/jpeg" } },
    title: "WebP to JPG Converter, Free and Private",
    description:
      "Convert WebP images saved from websites into JPG that opens anywhere. Free, no sign-up, and converted on your device, never uploaded.",
    h1: "Convert WebP to JPG",
    lede: "Saved an image from a website and got a .webp file? Turn it into a JPG that every app accepts, right here on your device.",
    howTo: convertSteps("WebP", "JPG"),
    sections: [
      {
        heading: "Why images download as WebP",
        body: [
          "Many websites serve images as WebP because the files are smaller and pages load faster. When you save one, you get a .webp file, which some older photo viewers, editors and upload forms can't open.",
          "Converting to JPG gives you a file that works in practically any app, printer or form.",
        ],
      },
      {
        heading: "Transparency and animation",
        body: [
          "WebP can have transparent areas; JPG can't, so those areas become white. If you need transparency, convert to PNG instead.",
          "Animated WebP files are converted as a single still frame.",
        ],
      },
    ],
    faqs: [
      {
        q: "Will the JPG look worse than the WebP?",
        a: "It's saved at high quality, so differences are very hard to see. The file may be a bit larger, since WebP is more efficient.",
      },
      {
        q: "Should I convert to PNG instead?",
        a: "Choose PNG if the image has a transparent background or is a graphic with sharp edges and text. Choose JPG for photos.",
      },
      {
        q: "Is my image uploaded?",
        a: "No. It's converted in your browser on this device.",
      },
    ],
    keywords: ["webp to jpg", "webp to jpeg", "convert webp to jpg", "webp converter free"],
    related: ["webp-to-png", "jpg-to-webp", "png-to-jpg", "compress-jpeg"],
  },
  {
    slug: "webp-to-png",
    drawer: "image",
    label: "WebP to PNG",
    tool: { href: "/format-converter", preset: { from: "WebP", to: PNG } },
    title: "WebP to PNG Converter, Free and Private",
    description:
      "Convert WebP images to PNG and keep transparent backgrounds. Free, no sign-up, and converted on your device, never uploaded to a server.",
    h1: "Convert WebP to PNG",
    lede: "Turn a WebP into a PNG that keeps its transparent background and opens in any editor. Converted on this device.",
    howTo: convertSteps("WebP", "PNG"),
    sections: [
      {
        heading: "PNG keeps what JPG would lose",
        body: [
          "Logos, icons, stickers and product cut-outs saved from websites are often WebP files with transparent backgrounds. Converting to PNG keeps that transparency, and PNG opens in every image editor and design tool.",
        ],
      },
      {
        heading: "Expect a larger file",
        body: [
          "PNG is lossless and less efficient than WebP, so the PNG may be noticeably bigger. That's normal. If you need it small again later, you can compress it or save a copy as WebP.",
        ],
      },
    ],
    faqs: [
      {
        q: "Is transparency kept?",
        a: "Yes. Transparent areas in the WebP stay transparent in the PNG.",
      },
      {
        q: "What about animated WebP?",
        a: "Only a single still frame is converted.",
      },
      {
        q: "Is my image uploaded?",
        a: "No. It's converted in your browser on this device.",
      },
    ],
    keywords: ["webp to png", "convert webp to png", "webp to png converter", "webp to png transparent"],
    related: ["webp-to-jpg", "png-to-webp", "jpg-to-png", "compress-png"],
  },
  {
    slug: "jpg-to-webp",
    drawer: "image",
    label: "JPG to WebP",
    tool: { href: "/format-converter", preset: { from: "JPG", to: WEBP } },
    title: "JPG to WebP Converter, Free and Private",
    description:
      "Convert JPG photos to WebP for smaller images and faster web pages. Free, no sign-up, and converted on your device, never uploaded.",
    h1: "Convert JPG to WebP",
    lede: "Make photos lighter for your website. Convert JPG to WebP here on your device, with no upload.",
    howTo: convertSteps("JPG", "WebP"),
    sections: [
      {
        heading: "Why websites use WebP",
        body: [
          "WebP usually produces smaller files than JPEG at the same visual quality. Smaller images make pages load faster, especially on phones, and page speed is one of the things search engines take into account.",
          "All current major browsers display WebP, so it's a safe choice for images on your own site.",
        ],
      },
      {
        heading: "When to keep JPG",
        body: [],
        points: [
          "Sending photos by email or messaging apps: some recipients' software may not open WebP.",
          "Printing, or uploading to forms that list only JPG or PNG.",
          "Archiving originals: keep your camera's original files and create WebP copies for the web.",
        ],
      },
    ],
    faqs: [
      {
        q: "How much smaller will my images be?",
        a: "It depends on the photo. WebP is often noticeably smaller than JPEG, but the exact saving varies with the content, so compare the sizes shown after converting.",
      },
      {
        q: "Can I convert many JPGs to WebP at once?",
        a: "Yes, with Batch Processing: choose WebP as the format, drop all your images, and download a ZIP.",
      },
      {
        q: "Is my image uploaded?",
        a: "No. It's converted in your browser on this device.",
      },
    ],
    keywords: ["jpg to webp", "jpeg to webp", "convert jpg to webp", "webp converter for website"],
    related: ["png-to-webp", "webp-to-jpg", "compress-image-to-500kb", "compress-jpeg"],
  },
  {
    slug: "png-to-webp",
    drawer: "image",
    label: "PNG to WebP",
    tool: { href: "/format-converter", preset: { from: "PNG", to: WEBP } },
    title: "PNG to WebP Converter, Free and Private",
    description:
      "Convert PNG to WebP for much smaller files that keep transparency. Free, no sign-up, and converted on your device, never uploaded to a server.",
    h1: "Convert PNG to WebP",
    lede: "Shrink PNG graphics and keep their transparent backgrounds. Converted on this device; nothing is uploaded.",
    howTo: convertSteps("PNG", "WebP"),
    sections: [
      {
        heading: "The best way to shrink a PNG for the web",
        body: [
          "PNG is lossless, so there's little to squeeze out of it as PNG. WebP supports transparency like PNG but compresses far more efficiently, which makes it the usual choice for logos, icons and cut-out product images on websites.",
        ],
      },
      {
        heading: "Check the result",
        body: [
          "The converter saves WebP at high quality. Look closely at sharp edges and small text in the converted image; for pixel-perfect graphics such as tiny icons or diagrams with fine lines, the original PNG may still be the better choice.",
        ],
      },
    ],
    faqs: [
      {
        q: "Is transparency kept?",
        a: "Yes. WebP supports transparency, so transparent areas stay transparent.",
      },
      {
        q: "Can I use WebP everywhere?",
        a: "All current major browsers support it. Some older desktop software and a few upload forms don't, so keep the PNG as a backup.",
      },
      {
        q: "Is my image uploaded?",
        a: "No. It's converted in your browser on this device.",
      },
    ],
    keywords: ["png to webp", "convert png to webp", "png to webp converter", "png to webp transparent"],
    related: ["compress-png", "jpg-to-webp", "webp-to-png", "png-to-jpg"],
  },
];

// ---------------------------------------------------------------------------
// PDF drawer
// ---------------------------------------------------------------------------

const pdfIntents: Intent[] = [
  {
    slug: "jpg-to-pdf",
    drawer: "pdf",
    label: "JPG to PDF",
    tool: { href: "/pdf-converter", preset: { pageSize: "a4", orientation: "portrait" } },
    title: "JPG to PDF Converter, Free and Private",
    description:
      "Convert JPG photos to PDF and combine several into one file. Choose A4 or Letter. Free, no sign-up, made on your device and never uploaded.",
    h1: "Convert JPG to PDF",
    lede: "Turn one photo or a whole set into a single PDF, in the order you choose. Made on this device; your photos are never uploaded.",
    howTo: [
      "Drop one or more JPG photos (PNG and WebP work too).",
      "Drag the thumbnails into page order and pick the page size. A4 portrait is preselected.",
      "Create the PDF and download it.",
    ],
    sections: [
      {
        heading: "A4 or Letter?",
        body: [
          "A4 (210 × 297 mm) is the standard paper size in most of the world. Letter (8.5 × 11 inches) is standard in the US and Canada. If the PDF will be printed, match the paper the recipient uses; if it will only be viewed on screen, either is fine.",
          "Use landscape for wide photos, receipts photographed sideways, or slides; portrait for documents and most phone photos.",
        ],
      },
      {
        heading: "Make photographed documents look like scans",
        body: [],
        points: [
          "Photograph pages flat, from directly above, in even daylight, to avoid shadows and slanted edges.",
          "Crop each photo to the page edges first if the background is distracting.",
          "Put several small images, such as receipts, on one page with the grid layout.",
          "If the PDF is too big to email, compress the photos first or run the finished PDF through Compress PDF.",
        ],
      },
    ],
    faqs: [
      {
        q: "Can I combine multiple JPGs into one PDF?",
        a: "Yes. Drop as many as you need; each becomes a page, or several per page with the grid layout. Drag thumbnails to set the order.",
      },
      {
        q: "Does it reduce the photo quality?",
        a: "JPG and PNG photos are placed on the page as they are, so the PDF looks like your originals. That also means large photos make a large PDF.",
      },
      {
        q: "Can I add iPhone HEIC photos?",
        a: "Yes. HEIC photos are converted to JPEG on your device as they're added.",
      },
      {
        q: "Are my photos uploaded?",
        a: "No. The PDF is created in your browser on this device.",
      },
    ],
    keywords: ["jpg to pdf", "jpeg to pdf", "convert jpg to pdf", "multiple jpg to one pdf", "photo to pdf"],
    related: ["heic-to-pdf", "compress-pdf-to-1mb", "compress-scanned-pdf", "compress-image-to-200kb"],
  },
  {
    slug: "heic-to-pdf",
    drawer: "pdf",
    label: "HEIC to PDF",
    tool: { href: "/pdf-converter", preset: { pageSize: "a4", orientation: "portrait" } },
    title: "HEIC to PDF: iPhone Photos to PDF, Free",
    description:
      "Turn iPhone HEIC photos into one PDF, for documents, receipts and forms. Free, no sign-up, made on your device so photos are never uploaded.",
    h1: "Convert iPhone HEIC photos to PDF",
    lede: "Photographed a document on your iPhone? Drop the HEIC photos and get one PDF, made on this device.",
    howTo: [
      "Drop your HEIC photos here. They're converted to JPEG on your device as they load.",
      "Drag them into page order and choose the page size.",
      "Create the PDF and download it.",
    ],
    sections: [
      {
        heading: "Why convert HEIC photos to PDF",
        body: [
          "iPhones save photos as HEIC by default, and many upload forms, offices and email recipients can't open HEIC. A PDF opens everywhere, keeps several pages together in order, and is what most forms expect for documents.",
        ],
      },
      {
        heading: "Tips for photographing documents with an iPhone",
        body: [],
        points: [
          "Lay the page on a dark, plain surface so its edges stand out.",
          "Hold the phone parallel to the page and turn off the flash to avoid glare.",
          "Take one photo per page, in order, so they line up when you drop them in.",
          "Want a scan-like workflow with your camera in the browser instead? Use Scan to PDF.",
        ],
      },
    ],
    faqs: [
      {
        q: "Do I need to convert HEIC to JPG first?",
        a: "No. HEIC photos are converted to JPEG automatically on your device when you add them.",
      },
      {
        q: "Can I mix HEIC, JPG and PNG in one PDF?",
        a: "Yes. Any mix of supported image types can go into the same PDF.",
      },
      {
        q: "Are my photos uploaded?",
        a: "No. Conversion and PDF creation both happen in your browser on this device.",
      },
    ],
    keywords: ["heic to pdf", "iphone photo to pdf", "convert heic to pdf", "heic to pdf converter free"],
    related: ["heic-to-jpg", "jpg-to-pdf", "compress-scanned-pdf", "compress-pdf-to-1mb"],
  },
  {
    slug: "compress-pdf-to-1mb",
    drawer: "pdf",
    label: "Compress PDF to 1 MB",
    tool: { href: "/pdf-compress", preset: { quality: 40, targetLabel: "under 1 MB" } },
    title: "Compress PDF to 1MB Online, Free",
    description:
      "Reduce a PDF toward 1 MB by recompressing its photos and scans. Free, no sign-up, and processed on your device, so the PDF is never uploaded.",
    h1: "Compress a PDF to 1 MB",
    lede: "Set up for strong compression to get a PDF under 1 MB for forms and portals. It works on PDFs that contain photos or scans, and the file never leaves this device.",
    howTo: [
      "Drop your PDF here, or choose it from your device.",
      "The quality is preset low for a small file. Raise it if images look too rough.",
      "Compress, check the new size, and download.",
    ],
    sections: [
      {
        heading: "Will my PDF get under 1 MB? An honest answer",
        body: [
          "PDF size mostly comes from images: scanned pages, photos and pictures inside the document. This tool shrinks the JPEG images inside a PDF. Text, fonts and vector drawings are left exactly as they are.",
        ],
        points: [
          "Scanned documents and photo-heavy PDFs: usually shrink a lot, often enough to reach 1 MB.",
          "PDFs with mostly text: are already small and won't shrink much, because there are few images to compress.",
          "PDFs whose images aren't JPEG (some exports from design apps): may not shrink with this tool.",
        ],
      },
      {
        heading: "If it is still over 1 MB",
        body: [],
        points: [
          "Try a lower quality setting, then check that the pages are still readable.",
          "Split off pages the form doesn't need with Split PDF, then compress what's left.",
          "If you are building the PDF from photos, compress the photos first, then make the PDF.",
          "Ask whether the portal accepts several smaller files instead of one large one.",
        ],
      },
    ],
    faqs: [
      {
        q: "Will text become blurry?",
        a: "No. Text and vector graphics aren't touched. Only embedded JPEG images are recompressed.",
      },
      {
        q: "Why didn't my PDF get smaller?",
        a: "It probably contains little or no JPEG image data, for example a document exported from Word with mostly text. Those PDFs are usually small already.",
      },
      {
        q: "Is 1 MB the same everywhere?",
        a: "Not quite: some sites count 1 MB as 1,000,000 bytes, others as 1,048,576. Aim for a little under 1 MB to be safe.",
      },
      {
        q: "Is my PDF uploaded?",
        a: "No. It's compressed in your browser on this device, which keeps confidential documents private.",
      },
    ],
    keywords: ["compress pdf to 1mb", "reduce pdf size to 1mb", "pdf under 1mb", "compress pdf for upload"],
    related: ["compress-scanned-pdf", "split-pdf-into-pages", "jpg-to-pdf", "compress-image-to-1mb"],
  },
  {
    slug: "compress-scanned-pdf",
    drawer: "pdf",
    label: "Compress a scanned PDF",
    tool: { href: "/pdf-compress", preset: { quality: 50 } },
    title: "Compress Scanned PDF Online, Free",
    description:
      "Shrink large scanned PDFs by recompressing the page images, keeping them readable. Free, no sign-up, processed on your device and never uploaded.",
    h1: "Compress a scanned PDF",
    lede: "Scanners and phone scan apps save huge files. Shrink the page images and keep them readable, without uploading your documents.",
    howTo: [
      "Drop the scanned PDF here, or choose it from your device.",
      "Adjust the quality if needed. Lower means smaller; check that small print stays readable.",
      "Compress, compare the sizes, and download.",
    ],
    sections: [
      {
        heading: "Why scanned PDFs are so large",
        body: [
          "A scanned PDF is really a stack of photos, one per page. Scanners often save those photos at high resolution and high quality, so even a few pages can run to many megabytes.",
          "Because the pages are images, scanned PDFs are exactly the kind of file this tool shrinks best: it recompresses each JPEG page image at the quality you choose.",
        ],
      },
      {
        heading: "Scan smaller next time",
        body: [],
        points: [
          "300 DPI is plenty for text documents; 150 to 200 DPI is often enough for on-screen reading.",
          "Scan in greyscale instead of colour when the document is black and white.",
          "Choose JPEG or a compressed PDF option in your scanner software if it offers one.",
        ],
      },
    ],
    faqs: [
      {
        q: "Will the text stay readable?",
        a: "At moderate settings, yes. Check the smallest print in the result before sending it; if it's fuzzy, raise the quality a little and compress again.",
      },
      {
        q: "Does this make the PDF searchable?",
        a: "No. It reduces file size only. It doesn't add a text layer (OCR) to scanned pages.",
      },
      {
        q: "Are my documents uploaded?",
        a: "No. Compression runs in your browser on this device, so IDs, contracts and statements stay private.",
      },
    ],
    keywords: ["compress scanned pdf", "reduce scanned pdf size", "shrink scanned document", "scanned pdf too large"],
    related: ["compress-pdf-to-1mb", "jpg-to-pdf", "heic-to-pdf", "split-pdf-into-pages"],
  },
  {
    slug: "split-pdf-into-pages",
    drawer: "pdf",
    label: "Split PDF into pages",
    tool: { href: "/pdf-split", preset: { mode: "each" } },
    title: "Split PDF Into Single Pages, Free",
    description:
      "Split a PDF into separate one-page PDF files and download them as a ZIP. Free, no sign-up, processed on your device and never uploaded.",
    h1: "Split a PDF into single pages",
    lede: "Every page becomes its own PDF. Download them together as a ZIP or one by one. Your document never leaves this device.",
    howTo: [
      "Drop your PDF here, or choose it from your device.",
      "Every page is already selected as the split mode. Switch to Pick pages or Ranges if you only need some of them.",
      "Split the PDF, then download all the single-page files as a ZIP, or one at a time.",
    ],
    sections: [
      {
        heading: "When single pages are useful",
        body: [],
        points: [
          "Uploading documents to a portal that wants each page, or each certificate, as a separate file.",
          "Sending one page of a contract or statement without sharing the rest.",
          "Sorting a scanned batch of receipts or forms into individual files.",
        ],
      },
      {
        heading: "Pages stay exactly as they were",
        body: [
          "Splitting copies each page into a new PDF without re-rendering it, so text stays selectable and images keep their quality. Files are named with the page number so they sort in order.",
          "Need a few pages together instead, such as pages 1 to 3? Choose Ranges and type them like 1-3, 8.",
        ],
      },
    ],
    faqs: [
      {
        q: "How do I get the files?",
        a: "Download them all at once as a ZIP file, with one PDF per page named by its page number, or download individual pages from the list.",
      },
      {
        q: "Can I extract just some pages?",
        a: "Yes. Choose Pick pages and tap the pages you want, or choose Ranges and type them, such as 2-4, 7.",
      },
      {
        q: "Is there a page limit?",
        a: "No fixed limit. Very long documents depend on your device's memory, since everything happens in the browser.",
      },
      {
        q: "Is my PDF uploaded?",
        a: "No. It's split in your browser on this device.",
      },
    ],
    keywords: ["split pdf into pages", "separate pdf pages", "split pdf into single pages", "pdf to individual pages"],
    related: ["delete-pages-from-pdf", "compress-pdf-to-1mb", "compress-scanned-pdf", "jpg-to-pdf"],
  },
  {
    slug: "delete-pages-from-pdf",
    drawer: "pdf",
    label: "Delete pages from a PDF",
    tool: { href: "/pdf-rotate" },
    title: "Delete Pages from PDF Online, Free",
    description:
      "Remove unwanted pages from a PDF and download the rest as one file. Free, no sign-up, and processed on your device, so the PDF is never uploaded.",
    h1: "Delete pages from a PDF",
    lede: "See every page, remove the ones you don't want, and download a clean copy. The PDF never leaves this device.",
    howTo: [
      "Drop your PDF here to see a thumbnail of every page.",
      "Remove the pages you don't need. You can also turn sideways pages and move pages into a new order.",
      "Download the new PDF. Your original file is left unchanged.",
    ],
    sections: [
      {
        heading: "Common reasons to remove pages",
        body: [],
        points: [
          "Blank pages picked up by a scanner, especially from double-sided scanning.",
          "Cover sheets, ads or terms pages you don't need to send along with a statement or invoice.",
          "Pages with information the recipient shouldn't see, before you share a document.",
          "Getting under an upload size limit by dropping pages a form doesn't ask for.",
        ],
      },
      {
        heading: "Removing a page is not the same as redacting",
        body: [
          "Deleting a page takes the whole page out of the new file. If you need to hide part of a page, such as an account number, that's redaction, which this tool doesn't do. Don't rely on covering text with a drawn box in another app either; the text underneath can often still be copied.",
        ],
      },
    ],
    faqs: [
      {
        q: "Can I undo a removed page?",
        a: "Yes, until you download. Removed pages stay visible in the page view and can be restored, and you can reset all changes.",
      },
      {
        q: "Does removing pages change the quality of the rest?",
        a: "No. The pages you keep are copied into the new PDF as they are, so text stays selectable and images stay sharp.",
      },
      {
        q: "How do I keep only a few pages instead?",
        a: "If you want to keep just a handful of pages from a long document, Split PDF with Pick pages may be quicker: tap the pages to keep and download them as one PDF.",
      },
      {
        q: "Is my PDF uploaded?",
        a: "No. Everything happens in your browser on this device.",
      },
    ],
    keywords: ["delete pages from pdf", "remove pages from pdf", "delete pdf pages online", "remove blank pages from pdf"],
    related: ["split-pdf-into-pages", "compress-pdf-to-1mb", "compress-scanned-pdf"],
  },
  {
    slug: "add-signature-image-to-pdf",
    drawer: "pdf",
    label: "Add a signature photo to a PDF",
    tool: { href: "/sign-pdf", preset: { start: "photo" } },
    title: "Add a Signature Image to a PDF, Free",
    description:
      "Photograph your signature on paper, remove the background and place it on a PDF. Free, no sign-up, and never uploaded.",
    h1: "Add a signature image to a PDF",
    lede: "Use a photo or scan of your real signature. The paper is removed, so only the ink lands on the page.",
    howTo: [
      "Drop your PDF here, or choose it from your device.",
      "Add a photo of your signature. Move the Ink to keep slider until the lines are clean.",
      "Place it on the page, select Finish PDF, then download the signed copy.",
    ],
    sections: [
      {
        heading: "Taking a photo that works well",
        body: ["The tool compares the ink with the paper around it, so light shadows drop out. A good photo still helps:"],
        points: [
          "Use a dark pen on plain white paper. Ruled lines may be picked up as ink.",
          "Hold the phone straight above the paper, with even light.",
          "Fill the frame with the signature, and keep other writing and the table edge out of the picture.",
        ],
      },
      {
        heading: "Already have a signature file?",
        body: [
          "A scan, a JPG or a transparent PNG works the same way. The ink is redrawn in one even black or blue, so a grey or yellowish scan doesn't leave a box around your signature.",
        ],
      },
    ],
    faqs: [
      {
        q: "Will there be a white box around my signature?",
        a: "No. The paper becomes transparent, so lines and text underneath stay visible.",
      },
      {
        q: "Parts of my signature are missing. What can I do?",
        a: "Move the Ink to keep slider up to bring back faint lines. If you then see smudges, take the photo again in better light or with a darker pen.",
      },
      {
        q: "Is my signature uploaded?",
        a: "No. The photo and the PDF are handled by your browser on this device, and neither is kept after you close the tab.",
      },
    ],
    keywords: ["add signature image to pdf", "insert signature in pdf", "scanned signature to pdf", "signature photo background remove"],
    related: ["add-initials-to-pdf", "compress-image-to-20kb", "jpg-to-pdf"],
  },
  {
    slug: "add-initials-to-pdf",
    drawer: "pdf",
    label: "Initial every page of a PDF",
    tool: { href: "/sign-pdf", preset: { start: "type" } },
    title: "Add Initials to Every Page of a PDF",
    description:
      "Type or draw your initials once and put them on every page of a PDF. Free, no sign-up, and the document stays on your device.",
    h1: "Add initials to every page of a PDF",
    lede: "Place your initials once, then copy them to all pages. The document never leaves this device.",
    howTo: [
      "Drop your PDF here, or choose it from your device.",
      "Type your initials, pick a handwriting style, and move them to the right spot.",
      "Select Put on every page, then Finish PDF, and download.",
    ],
    sections: [
      {
        heading: "When every page needs initials",
        body: [
          "Rental agreements, employment contracts and loan papers often ask for initials at the foot of each page, to show that you have seen all of them, plus a full signature at the end.",
          "You can do both in one go: put your initials on every page, then make a second signature with your full name and place it on the last page.",
        ],
      },
      {
        heading: "Adjusting single pages",
        body: [
          "Copies start in the same spot on each page. If they cover text somewhere, open that page and move or remove just that copy. The others stay where they are.",
        ],
      },
    ],
    faqs: [
      {
        q: "Can I leave out some pages?",
        a: "Yes. Put your initials on every page, then open the pages you want to skip and select Remove.",
      },
      {
        q: "Can I use initials and a full signature together?",
        a: "Yes. Select New signature to make another one. Both stay available until you close the tab.",
      },
      {
        q: "Is my document uploaded?",
        a: "No. Everything happens in your browser on this device.",
      },
    ],
    keywords: ["add initials to pdf", "initial every page pdf", "initial pdf online", "put initials on all pages"],
    related: ["add-signature-image-to-pdf", "split-pdf-into-pages", "compress-pdf-to-1mb"],
  },
  {
    slug: "pdf-to-png",
    drawer: "pdf",
    label: "PDF to PNG",
    tool: { href: "/pdf-to-jpg", preset: { type: "image/png" } },
    title: "PDF to PNG Converter, Free & Private",
    description:
      "Convert PDF pages to sharp PNG images. Pick the pages and size, then download one file or a ZIP. Free, and never uploaded.",
    h1: "Convert PDF to PNG",
    lede: "PNG is already selected. Every page becomes a sharp image, made on this device.",
    howTo: [
      "Drop your PDF here, or choose it from your device.",
      "PNG is already selected. Choose a size, and pick pages if you don't need them all.",
      "Select Convert to PNG, then download the images, together as a ZIP or one by one.",
    ],
    sections: [
      {
        heading: "When PNG is the better choice",
        body: ["PNG keeps every pixel exactly as it was drawn, which shows most around thin lines and letters:"],
        points: [
          "Charts, diagrams, plans and maps, where JPG leaves faint marks beside the lines.",
          "Pages of small text that people will zoom in on.",
          "Images you will edit again, because PNG doesn't lose quality each time it's saved.",
        ],
      },
      {
        heading: "When to use JPG instead",
        body: [
          "Pages that are mostly photos, and scans, become very large as PNG with little visible gain. Switch the format to JPG for those, or when a form only accepts JPG.",
        ],
      },
    ],
    faqs: [
      {
        q: "Will the background be transparent?",
        a: "No. PDF pages are drawn on white, like paper, so the PNG has a white background.",
      },
      {
        q: "Why are the PNG files so big?",
        a: "PNG doesn't throw anything away to save space. Choose a smaller size, or switch to JPG if the page is mostly photos.",
      },
      {
        q: "Is my PDF uploaded?",
        a: "No. The pages are drawn by your browser on this device.",
      },
    ],
    keywords: ["pdf to png", "convert pdf to png", "pdf to png high resolution", "save pdf page as png"],
    related: ["pdf-to-jpg-300-dpi", "png-to-jpg", "split-pdf-into-pages"],
  },
  {
    slug: "pdf-to-jpg-300-dpi",
    drawer: "pdf",
    label: "PDF to JPG at 300 DPI",
    tool: { href: "/pdf-to-jpg", preset: { type: "image/jpeg", dpi: "300" } },
    title: "PDF to JPG at 300 DPI, Free",
    description:
      "Convert PDF pages to high-resolution 300 DPI JPG images for printing. Free, no sign-up, and the PDF never leaves your device.",
    h1: "Convert PDF to JPG at 300 DPI",
    lede: "The large, print-ready size is already selected. Your PDF never leaves this device.",
    howTo: [
      "Drop your PDF here, or choose it from your device.",
      "Large (300 DPI) is already selected. Pick pages if you don't need them all.",
      "Select Convert to JPG, then download the images.",
    ],
    sections: [
      {
        heading: "How many pixels you get",
        body: ["300 DPI means 300 pixels for every inch of the page. For common paper sizes that comes to:"],
        points: [
          "A4: about 2480 × 3508 pixels.",
          "US Letter: 2550 × 3300 pixels.",
          "A5: about 1748 × 2480 pixels.",
        ],
      },
      {
        heading: "The DPI value is saved in the file",
        body: [
          "Print shops and some application portals check the DPI written inside a JPG, not only its pixels. The images made here carry it, so programs that read it place the page at its real paper size.",
          "Pages of A3 size or larger are saved with slightly fewer pixels, because many phones can't handle pictures that big. The tool tells you when it does this.",
        ],
      },
    ],
    faqs: [
      {
        q: "Will 300 DPI make a blurry scan sharper?",
        a: "No. Text and drawings in a PDF come out sharp at any size, but a scan or photo only has the detail it was made with. Going higher makes the file bigger, not clearer.",
      },
      {
        q: "The files are too big to upload. What can I do?",
        a: "Choose Standard (150 DPI), lower the JPG quality a little, or shrink a finished image to an exact size limit with the image compressor.",
      },
      {
        q: "Is my PDF uploaded?",
        a: "No. The images are made by your browser on this device.",
      },
    ],
    keywords: ["pdf to jpg 300 dpi", "pdf to jpg high quality", "high resolution pdf to jpg", "pdf to image for printing"],
    related: ["pdf-to-png", "compress-image-to-1mb", "jpg-to-pdf"],
  },
];

// ---------------------------------------------------------------------------
// Registry and helpers
// ---------------------------------------------------------------------------

export const allIntents: Intent[] = [...compressIntents, ...sizeIntents, ...convertIntents, ...pdfIntents];

const bySlug = new Map(allIntents.map((intent) => [intent.slug, intent]));

export function getIntent(slug: string): Intent | undefined {
  return bySlug.get(slug);
}

/** Intents that embed the given tool (registry href, e.g. "/image-editor"). */
export function intentsForTool(href: string): Intent[] {
  return allIntents.filter((intent) => intent.tool.href === href);
}

export function intentsByDrawer(drawer: IntentDrawer): Intent[] {
  return allIntents.filter((intent) => intent.drawer === drawer);
}

/** Related intents for a page, resolved and filtered to ones that exist. */
export function relatedIntents(slug: string): Intent[] {
  const intent = getIntent(slug);
  if (!intent) return [];
  return intent.related.map((s) => getIntent(s)).filter((i): i is Intent => Boolean(i));
}
