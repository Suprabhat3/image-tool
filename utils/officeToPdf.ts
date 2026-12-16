import * as XLSX from 'xlsx';
import { convertHtmlToPdf } from './htmlToPdf';
import { DOC_CLASS, DOC_PREVIEW_CSS, HTML_DOC_CSS, MARKDOWN_DOC_CSS, markdownToHtml, prepareHtmlDocument, stripActiveContent } from './markdownStyles';
import type { PDFOptions } from './pdfProcessor';

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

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

export async function convertExcelToPdf(
  file: File,
  options: PDFOptions = { pageSize: 'a4', orientation: 'landscape', margin: 10 }
): Promise<File> {
  if (!isExcelFile(file)) {
    throw new Error('Please upload a valid Excel or CSV file (.xlsx, .xls or .csv).');
  }

  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array' });

  let html = '';
  for (const sheetName of workbook.SheetNames) {
    const sheet = workbook.Sheets[sheetName];
    html += `<h2>${escapeHtml(sheetName)}</h2>`;
    html += XLSX.utils.sheet_to_html(sheet);
  }

  const pdfName = file.name.replace(/\.[^/.]+$/, '') + '.pdf';
  return convertHtmlToPdf(html, options, pdfName);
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
