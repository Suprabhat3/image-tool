import JSZip from 'jszip';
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

async function extractSlideTexts(xml: string): Promise<string[]> {
  const texts: string[] = [];
  const regex = /<a:t[^>]*>([^<]*)<\/a:t>/g;
  let match;
  while ((match = regex.exec(xml)) !== null) {
    if (match[1].trim()) texts.push(match[1]);
  }
  return texts;
}

export async function convertPptxToPdf(
  file: File,
  options: PDFOptions = { pageSize: 'a4', orientation: 'landscape', margin: 10 }
): Promise<File> {
  if (!isPptxFile(file)) {
    throw new Error('Please upload a valid .pptx PowerPoint file.');
  }

  const zip = await JSZip.loadAsync(await file.arrayBuffer());
  const slideFiles = Object.keys(zip.files)
    .filter((name) => /ppt\/slides\/slide\d+\.xml/.test(name))
    .sort((a, b) => {
      const numA = parseInt(a.match(/slide(\d+)/)?.[1] || '0', 10);
      const numB = parseInt(b.match(/slide(\d+)/)?.[1] || '0', 10);
      return numA - numB;
    });

  if (slideFiles.length === 0) {
    throw new Error('No slides found in the presentation.');
  }

  let html = '';
  for (let i = 0; i < slideFiles.length; i++) {
    const xml = await zip.files[slideFiles[i]].async('text');
    const texts = await extractSlideTexts(xml);
    html += `<div style="page-break-after:always;min-height:480px;border:1px solid #e5e5e5;border-radius:8px;padding:32px;margin-bottom:24px;background:#fafafa;">`;
    html += `<p style="color:#888;font-size:10pt;margin:0 0 20px;">Slide ${i + 1}</p>`;
    if (texts.length === 0) {
      html += `<p style="color:#aaa;font-style:italic;">(No text content on this slide)</p>`;
    } else {
      html += texts
        .map(
          (t, idx) =>
            `<p style="margin:0 0 ${idx === 0 ? '16px' : '10px'};${idx === 0 ? 'font-size:16pt;font-weight:bold;' : ''}">${escapeHtml(t)}</p>`
        )
        .join('');
    }
    html += '</div>';
  }

  const pdfName = file.name.replace(/\.[^/.]+$/, '') + '.pdf';
  return convertHtmlToPdf(html, options, pdfName);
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
