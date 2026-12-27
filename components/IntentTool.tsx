"use client";

/**
 * Renders the working tool for an intent page, with the intent's preset
 * applied as initial state. Each tool is code-split so an intent page only
 * loads the one tool it embeds.
 *
 * Receives the tool spec (href + preset) rather than the slug so the intent
 * copy in lib/intents.ts stays on the server and out of the client bundle.
 */
import dynamic from "next/dynamic";
import type { IntentToolSpec } from "@/lib/intents";

function ToolLoading() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex min-h-[320px] w-full items-center justify-center rounded-lg border border-rule bg-card font-type text-sm text-ink-3"
    >
      Opening the tool…
    </div>
  );
}


const ImageEditorTool = dynamic(() => import("@/components/tools/ImageEditorTool"), { loading: ToolLoading });
const FormatConverterTool = dynamic(() => import("@/components/tools/FormatConverterTool"), { loading: ToolLoading });
const BatchProcessorTool = dynamic(() => import("@/components/tools/BatchProcessorTool"), { loading: ToolLoading });
const PdfConverter = dynamic(() => import("@/components/PdfConverter"), { loading: ToolLoading });
const PdfCompressor = dynamic(() => import("@/components/PdfCompressor"), { loading: ToolLoading });
const PdfSplitTool = dynamic(() => import("@/components/tools/PdfSplitTool"), { loading: ToolLoading });
const PdfRotateTool = dynamic(() => import("@/components/tools/PdfRotateTool"), { loading: ToolLoading });
const PdfMerger = dynamic(() => import("@/components/PdfMerger"), { loading: ToolLoading });
const ScanToPdfTool = dynamic(() => import("@/components/tools/ScanToPdfTool"), { loading: ToolLoading });
const PdfToWordTool = dynamic(() => import("@/components/tools/PdfToWordTool"), { loading: ToolLoading });
const DocsToPdfConverter = dynamic(() => import("@/components/DocsToPdfConverter"), { loading: ToolLoading });
const OfficeToPdfTool = dynamic(() => import("@/components/tools/OfficeToPdfTool"), { loading: ToolLoading });
const HtmlMarkdownToPdfTool = dynamic(() => import("@/components/tools/HtmlMarkdownToPdfTool"), { loading: ToolLoading });
const PdfPageNumbersTool = dynamic(() => import("@/components/tools/PdfPageNumbersTool"), { loading: ToolLoading });
const SignPdfTool = dynamic(() => import("@/components/tools/SignPdfTool"), { loading: ToolLoading });

const PdfToImagesTool = dynamic(() => import("@/components/tools/PdfToImagesTool"), { loading: ToolLoading });
const ProtectPdfTool = dynamic(() => import("@/components/tools/ProtectPdfTool"), { loading: ToolLoading });
const UnlockPdfTool = dynamic(() => import("@/components/tools/UnlockPdfTool"), { loading: ToolLoading });

export default function IntentTool({ tool }: { tool: IntentToolSpec }) {
  switch (tool.href) {
    case "/image-editor":
      return <ImageEditorTool preset={tool.preset} />;
    case "/format-converter":
      return <FormatConverterTool preset={tool.preset} />;
    case "/batch-process":
      return <BatchProcessorTool preset={tool.preset} />;
    case "/pdf-converter":
      return <PdfConverter preset={tool.preset} />;
    case "/pdf-compress":
      return <PdfCompressor preset={tool.preset} />;
    case "/pdf-split":
      return <PdfSplitTool preset={tool.preset} />;
    case "/pdf-rotate":
      return <PdfRotateTool preset={tool.preset} />;
    case "/sign-pdf":
      return <SignPdfTool preset={tool.preset} />;
    case "/pdf-to-jpg":
      return <PdfToImagesTool preset={tool.preset} />;
    case "/protect-pdf":
      return <ProtectPdfTool />;
    case "/unlock-pdf":
      return <UnlockPdfTool />;
    case "/pdf-merge":
      return <PdfMerger />;
    case "/scan-to-pdf":
      return <ScanToPdfTool />;
    case "/pdf-to-word":
      return <PdfToWordTool />;
    case "/docs-to-pdf":
      return <DocsToPdfConverter />;
    case "/excel-to-pdf":
      return <OfficeToPdfTool type="excel" />;
    case "/ppt-to-pdf":
      return <OfficeToPdfTool type="pptx" />;
    case "/html-to-pdf":
      return <HtmlMarkdownToPdfTool mode="html" />;
    case "/markdown-to-pdf":
      return <HtmlMarkdownToPdfTool mode="markdown" />;
    case "/pdf-page-numbers":
      return <PdfPageNumbersTool />;
  }
}
