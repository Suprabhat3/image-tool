import { outputName } from './fileNames';
import { openPdfDocument } from './pdfThumbnails';

/** PDF passwords longer than this (in UTF-8 bytes) are cut off, so they are refused instead. */
export const MAX_PASSWORD_BYTES = 127;

/** The password as it goes into the file: the same letters typed on another device must match. */
export const normalizePassword = (password: string) => password.normalize('NFKC');

export function passwordProblem(password: string): string | null {
  if (!password) return 'Type a password.';
  if (new TextEncoder().encode(normalizePassword(password)).length > MAX_PASSWORD_BYTES) {
    return 'That password is too long for a PDF. Use a shorter one.';
  }
  return null;
}

/** qpdf options that lock a PDF with AES-256. */
export function protectAttempts(password: string): string[][] {
  const p = normalizePassword(password);
  return [['--encrypt', `--user-password=${p}`, `--owner-password=${p}`, '--bits=256', '--']];
}

/** qpdf options that remove a password, trying each way it may have been stored. */
export function unlockAttempts(password: string): string[][] {
  const attempts = [...new Set([password, normalizePassword(password)])].map((p) => [`--password=${p}`, '--decrypt']);
  // Older PDFs store accented letters as single bytes rather than UTF-8.
  const codes = Array.from(password, (c) => c.codePointAt(0)!);
  if (codes.some((c) => c > 0x7f) && codes.every((c) => c <= 0xff)) {
    const hex = codes.map((c) => c.toString(16).padStart(2, '0')).join('');
    attempts.push(['--password-mode=hex-bytes', `--password=${hex}`, '--decrypt']);
  }
  return attempts;
}

export interface LockInfo {
  pages: number;
  /**
   * open: no protection. restricted: opens freely, but limits printing, copying or
   * editing. password: can't be opened without the right one. unsupported: locked
   * in a way that isn't a password, such as a certificate. unreadable: not a working PDF.
   */
  state: 'open' | 'restricted' | 'password' | 'unsupported' | 'unreadable';
}

/** How a PDF is locked. With a password, "password" means that one is wrong. Never throws. */
export async function inspectLock(file: File, password?: string): Promise<LockInfo> {
  const task = await openPdfDocument(await file.arrayBuffer(), password).catch(() => null);
  if (!task) return { pages: 0, state: 'unreadable' };
  try {
    const pdf = await task.promise;
    const { info } = await pdf.getMetadata();
    const locked = !!(info as { EncryptFilterName?: string | null }).EncryptFilterName;
    return { pages: pdf.numPages, state: locked ? 'restricted' : 'open' };
  } catch (error) {
    const { name, message } = error as Error;
    if (name === 'PasswordException') return { pages: 0, state: 'password' };
    return { pages: 0, state: /encryption/i.test(message) ? 'unsupported' : 'unreadable' };
  } finally {
    await task.destroy().catch(() => {});
  }
}

async function qpdf(file: File, attempts: string[][]): Promise<Uint8Array | null> {
  const pdf = new Uint8Array(await file.arrayBuffer());
  const worker = new Worker(new URL('./qpdf.worker.ts', import.meta.url), { type: 'module' });
  try {
    return await new Promise((resolve, reject) => {
      worker.onmessage = (event: MessageEvent<Uint8Array | null>) => resolve(event.data);
      worker.onerror = (event) => reject(new Error(event.message || 'The PDF engine could not start'));
      worker.postMessage({ pdf, attempts }, [pdf.buffer]);
    });
  } finally {
    worker.terminate(); // frees all of its memory
  }
}

const renamed = (file: File, bytes: Uint8Array, suffix: string) =>
  new File([bytes as BlobPart], outputName(file.name, suffix, 'pdf'), { type: 'application/pdf' });

/** A copy that only opens with the password. Checked before it is returned. */
export async function protectPdf(file: File, password: string): Promise<File> {
  const bytes = await qpdf(file, protectAttempts(password));
  if (!bytes) throw new Error('Could not protect the PDF');
  const locked = renamed(file, bytes, 'protected');
  const [without, withIt] = [await inspectLock(locked), await inspectLock(locked, normalizePassword(password))];
  if (without.state !== 'password' || withIt.state !== 'restricted') throw new Error('The protected PDF failed its check');
  return locked;
}

/** A copy without any password or restrictions. Checked before it is returned. */
export async function unlockPdf(file: File, password: string): Promise<File> {
  const bytes = await qpdf(file, unlockAttempts(password));
  if (!bytes) throw new Error('Could not unlock the PDF');
  const open = renamed(file, bytes, 'unlocked');
  if ((await inspectLock(open)).state !== 'open') throw new Error('The unlocked PDF failed its check');
  return open;
}
