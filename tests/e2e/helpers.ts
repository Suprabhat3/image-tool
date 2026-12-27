import { readFile } from "node:fs/promises";
import type { Page } from "@playwright/test";

/** Choose files in the page's drop area. */
export async function choose(page: Page, ...files: { name: string; mimeType: string; buffer: Buffer | Uint8Array }[]) {
  // Uploading before React attaches would be lost, so wait for the picker to be live.
  const input = page.locator('main input[type="file"]').first();
  await input.waitFor({ state: "attached" });
  await page.waitForFunction(
    (el) => !!el && Object.keys(el).some((k) => k.startsWith("__reactProps")),
    await input.elementHandle(),
  );
  await input.setInputFiles(files.map((f) => ({ ...f, buffer: Buffer.from(f.buffer) })));
}

/** Click something that downloads, and return the file's bytes. */
export async function download(page: Page, name: RegExp) {
  const started = page.waitForEvent("download");
  await page.getByRole("main").getByRole("button", { name }).or(page.getByRole("main").getByRole("link", { name })).first().click();
  const file = await started;
  return { name: file.suggestedFilename(), bytes: new Uint8Array(await readFile(await file.path())) };
}

export const PDF = "application/pdf";

/** "a_merged_2026-12-27_143205.pdf": what was done, then the time of the download. */
export const named = (base: string, ext: string) => new RegExp(`^${base}_\\d{4}-\\d{2}-\\d{2}_\\d{6}\\.${ext}$`);
