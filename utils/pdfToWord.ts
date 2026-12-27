import { outputName } from './fileNames';
import { Document, Packer, Paragraph, TextRun, PageBreak } from 'docx';
import { openPdfDocument } from './pdfThumbnails';

export async function convertPdfToWord(
  file: File,
  onProgress?: (done: number, total: number) => void
): Promise<File> {
  const arrayBuffer = await file.arrayBuffer();
  const task = await openPdfDocument(arrayBuffer);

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
  const docxName = outputName(file.name, 'converted', 'docx');
  return new File([blob], docxName, {
    type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  });
}
