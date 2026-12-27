/** Runs qpdf off the main thread: a large PDF can take several seconds. */
import { runQpdf } from './qpdf';

// Bundled locally. Workers can start from a blob: address, where a path alone doesn't resolve.
const wasm = new URL(
  new URL('@neslinesli93/qpdf-wasm/dist/qpdf.wasm', import.meta.url).toString(),
  self.location.origin
).toString();

const scope = self as unknown as {
  onmessage: (event: MessageEvent<{ pdf: Uint8Array; attempts: string[][] }>) => void;
  postMessage(message: Uint8Array | null, transfer: Transferable[]): void;
};

scope.onmessage = async ({ data }) => {
  // Always answer, even if the engine can't start, so the page never waits forever.
  const result = await runQpdf(data.pdf, data.attempts, { locateFile: () => wasm }).catch((error) => {
    console.error(error);
    return null;
  });
  scope.postMessage(result, result ? [result.buffer] : []);
};
