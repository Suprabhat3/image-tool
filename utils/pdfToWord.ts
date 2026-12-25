import { Document, Packer, Paragraph, TextRun, PageBreak } from 'docx';

let pdfjsLib: typeof import('pdfjs-dist') | null = null;

async function getPdfJs() {
  if (!pdfjsLib) {
    pdfjsLib = await import('pdfjs-dist');
    pdfjsLib.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString(); // bundled locally: no third-party fetch
  }
  return pdfjsLib;
}

export async function convertPdfToWord(
  file: File,
  onProgress?: (done: number, total: number) => void
): Promise<File> {
  const { getDocument } = await getPdfJs();
  const arrayBuffer = await file.arrayBuffer();
  const task = getDocument({ data: arrayBuffer });

  const children: (Paragraph)[] = [];

  try {
    const pdf = await task.promise;
    onProgress?.(0, pdf.numPages);
    for (let i = 1; i <= pdf.numPages; i++) {
      if (i > 1) onProgress?.(i - 1, pdf.numPages);
      const page = await pdf.getPage(i);
      const content = await page.getTextContent();
      const text = content.items
        .map((item) => ('str' in item ? item.str : ''))
        .join(' ')
        .trim();

      if (text) {
        children.push(
          new Paragraph({
            children: [new TextRun({ text, size: 24 })],
            spacing: { after: 200 },
          })
        );
      } else {
        children.push(
          new Paragraph({
            children: [new TextRun({ text: `[Page ${i} — no extractable text]`, italics: true, size: 22 })],
            spacing: { after: 200 },
          })
        );
      }

      if (i < pdf.numPages) {
        children.push(new Paragraph({ children: [new PageBreak()] }));
      }
    }

    onProgress?.(pdf.numPages, pdf.numPages);
  } finally {
    // Release the worker and document before building the Word file.
    await task.destroy().catch(() => {});
  }

  const doc = new Document({
    sections: [{ children }],
  });

  const blob = await Packer.toBlob(doc);
  const docxName = file.name.replace(/\.[^/.]+$/, '') + '.docx';
  return new File([blob], docxName, {
    type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  });
}
