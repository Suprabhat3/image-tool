import JSZip from 'jszip';
import { toast } from '@/components/Toaster';

export async function downloadFilesAsZip(files: File[], zipName: string): Promise<void> {
  const zip = new JSZip();
  files.forEach((file) => zip.file(file.name, file));
  const blob = await zip.generateAsync({ type: 'blob' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = zipName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function downloadFile(file: File): void {
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = file.name;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

// Some OS/browser combinations report an empty MIME type for PDFs picked via
// drag-and-drop, so fall back to the file extension.
export function isPdfFile(file: File): boolean {
  return file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
}

/**
 * Everything is processed on-device, so very large inputs can freeze the tab.
 * Shows an informational toast when any file exceeds the limit.
 */
export function warnIfLargeFiles(files: File[], limitMB: number = 50): void {
  const large = files.filter((f) => f.size > limitMB * 1024 * 1024);
  if (large.length > 0) {
    toast(
      `${large.length === 1 ? `"${large[0].name}" is` : `${large.length} files are`} over ${limitMB} MB. Processing happens in your browser and may take a while.`,
      'info'
    );
  }
}

export function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 Bytes';
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}
