import { convertHtmlToPdf } from './htmlToPdf';
import { DOC_CLASS, DOC_PREVIEW_CSS, HTML_DOC_CSS, MARKDOWN_DOC_CSS, markdownToHtml, prepareHtmlDocument, stripActiveContent } from './markdownStyles';
import type { ExcelPdfOptions } from './excelToPdf';
import type { PDFOptions } from './pdfProcessor';

export function isPptxFile(file: File): boolean {
  const name = file.name.toLowerCase();
  return (
    name.endsWith('.pptx') ||
    file.type === 'application/vnd.openxmlformats-officedocument.presentationml.presentation'
  );
}

export function isExcelFile(file: File): boolean {
  const name = file.name.toLowerCase();
  return (
    name.endsWith('.xlsx') ||
    name.endsWith('.xls') ||
    name.endsWith('.csv') ||
    file.type === 'text/csv' ||
    file.type === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' ||
    file.type === 'application/vnd.ms-excel'
  );
}

/**
 * Give the off-screen render container the shared document stylesheet
 * (the same one the live preview uses), so the PDF matches the preview.
 * The <style> sits inside the container: html2canvas clones the document,
 * so it travels with the content.
 */
function applyDocStylesheet(container: HTMLElement, css: string): void {
  container.classList.add(DOC_CLASS);
  const style = document.createElement('style');
  style.textContent = css;
  container.prepend(style);
}

function applyMarkdownStyles(container: HTMLElement): void {
  // Same sheet as the live preview (incl. task-list boxes), so the PDF matches it.
  applyDocStylesheet(container, MARKDOWN_DOC_CSS + DOC_PREVIEW_CSS);
}

function applyHtmlStyles(container: HTMLElement): void {
  applyDocStylesheet(container, HTML_DOC_CSS + DOC_PREVIEW_CSS);
}

/** Every visible sheet, laid out on pages the way Excel would print it. */
export async function convertExcelToPdf(
  file: File,
  options: ExcelPdfOptions = { layout: 'file', pageSize: 'a4', orientation: 'portrait' },
  onProgress?: (done: number, total: number) => void
): Promise<File> {
  if (!isExcelFile(file)) {
    throw new Error('Please upload a valid Excel or CSV file (.xlsx, .xls or .csv).');
  }
  const { renderExcelToPdf } = await import('./excelToPdf');
  return renderExcelToPdf(file, options, onProgress);
}

/** Every slide becomes one page that looks like the slide, at the slide's own size. */
export async function convertPptxToPdf(
  file: File,
  onProgress?: (done: number, total: number) => void
): Promise<File> {
  if (!isPptxFile(file)) {
    throw new Error('Please upload a valid .pptx PowerPoint file.');
  }
  const { renderPptxToPdf } = await import('./pptxToPdf');
  return renderPptxToPdf(file, onProgress);
}

export async function convertMarkdownToPdf(
  markdown: string,
  options: PDFOptions = { pageSize: 'a4', orientation: 'portrait', margin: 20 },
  filename = 'document.pdf'
): Promise<File> {
  const html = stripActiveContent(markdownToHtml(markdown));
  return convertHtmlToPdf(html, options, filename, applyMarkdownStyles);
}

export async function convertHtmlStringToPdf(
  html: string,
  options: PDFOptions = { pageSize: 'a4', orientation: 'portrait', margin: 20 },
  filename = 'document.pdf'
): Promise<File> {
  return convertHtmlToPdf(stripActiveContent(prepareHtmlDocument(html)), options, filename, applyHtmlStyles);
}
