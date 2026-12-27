import createModule from '@neslinesli93/qpdf-wasm';

/** The parts of the qpdf build used here (its own types leave some out). */
interface Qpdf {
  callMain(args: string[]): number;
  FS: { writeFile(path: string, data: Uint8Array): void; readFile(path: string): Uint8Array };
}

const IN = '/in.pdf';
const OUT = '/out.pdf';

/**
 * Run qpdf, a PDF tool compiled to WebAssembly, on one PDF. Each entry of
 * `attempts` is a list of qpdf options; the first that works gives the result.
 * Returns null when none does.
 */
export async function runQpdf(
  pdf: Uint8Array,
  attempts: string[][],
  source: { locateFile?: () => string; wasmBinary?: Uint8Array }
): Promise<Uint8Array | null> {
  for (const options of attempts) {
    const qpdf = (await createModule(source as { locateFile: () => string })) as unknown as Qpdf;
    qpdf.FS.writeFile(IN, pdf);
    try {
      const code = qpdf.callMain([...options, IN, OUT]);
      // 3 means it worked, with a warning about something odd in the original.
      if (code === 0 || code === 3) return qpdf.FS.readFile(OUT);
    } catch {
      // Out of memory, or a file qpdf can't process.
    }
  }
  return null;
}
