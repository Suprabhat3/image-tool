import { expect, test } from "@playwright/test";
import { makePdf, makeRestrictedPdf, qpdf } from "../fixtures";
import { readPdf } from "../readPdf";
import { PDF, choose, download, named } from "./helpers";

const locked = async (password: string) =>
  (await qpdf(await makePdf([{}, {}]), ["--encrypt", `--user-password=${password}`, "--owner-password=owner", "--bits=256", "--"]))!;

test("protect a PDF, and nothing is sent", async ({ page }, info) => {
  const sent: string[] = [];
  page.on("request", (r) => (r.method() !== "GET" || r.url().includes("horse")) && sent.push(r.url()));
  await page.goto("/protect-pdf");
  await choose(page, { name: "payslip.pdf", mimeType: PDF, buffer: await makePdf([{}]) });

  // Submitting without a password explains itself and goes to the field.
  await page.getByRole("button", { name: "Protect PDF" }).click();
  const field = page.getByLabel("Password to open the PDF");
  await expect(page.getByText("Type a password.", { exact: true })).toBeVisible();
  await expect(field).toBeFocused();

  await field.fill("horse battery é");
  await expect(page.getByText("Type a password.", { exact: true })).toHaveCount(0);
  await expect(field).toHaveAttribute("type", "password");
  await page.getByRole("button", { name: "Show password" }).click();
  await expect(field).toHaveAttribute("type", "text");
  await expect(page.getByAltText("Page 1")).toBeVisible();
  await page.screenshot({ path: info.outputPath("protect.png"), fullPage: true });
  await field.press("Enter");

  await expect(page.getByRole("heading", { name: "Your PDF is protected" })).toBeFocused();
  await page.getByRole("button", { name: "Show password" }).click();
  await expect(page.getByTestId("revealed")).toHaveText("horse battery é");
  await page.screenshot({ path: info.outputPath("protected.png"), fullPage: true });
  const file = await download(page, /Download protected PDF/);
  expect(file.name).toMatch(named("payslip_protected", "pdf"));
  await expect(readPdf(file.bytes)).rejects.toThrow(/password/i);
  expect((await readPdf(file.bytes, "horse battery é"))[0].text).toBe("Page 1");
  expect(sent).toEqual([]);
});

test("a locked PDF goes from Split to Unlock and back", async ({ page }, info) => {
  await page.goto("/pdf-split");
  await choose(page, { name: "statement.pdf", mimeType: PDF, buffer: await locked("ABCD1990") });
  await page.getByRole("button", { name: "Unlock this PDF" }).click();

  const field = page.getByLabel("Password for this PDF");
  await field.fill("abcd1990");
  await page.getByRole("button", { name: "Unlock PDF", exact: true }).click();
  await expect(page.getByText("That password doesn’t open this PDF.")).toBeVisible();
  await expect(field).toBeFocused();
  await page.screenshot({ path: info.outputPath("wrong.png"), fullPage: true });

  await field.fill("ABCD1990");
  await field.press("Enter");
  await expect(page.getByRole("heading", { name: "Your PDF is unlocked" })).toBeFocused();
  await expect(page.getByAltText("Page 2")).toBeVisible();
  // Split's message must not follow along and cover the download button.
  await expect(page.getByText("can’t be opened")).toHaveCount(0);
  await page.screenshot({ path: info.outputPath("unlocked.png"), fullPage: true });
  const file = await download(page, /Download unlocked PDF/);
  expect(file.name).toMatch(named("statement_unlocked", "pdf"));
  expect(await readPdf(file.bytes)).toHaveLength(2);

  await page.getByRole("button", { name: "Continue to Split PDF" }).click();
  await expect(page).toHaveURL(/\/pdf-split$/);
  await expect(page.getByRole("button", { name: "Page 2" })).toBeVisible();
});

test("limits are removed without a password", async ({ page }) => {
  await page.goto("/unlock-pdf");
  await choose(page, { name: "a.pdf", mimeType: PDF, buffer: await makeRestrictedPdf(await makePdf([{}])) });
  await expect(page.getByText("No password needed")).toBeVisible();
  await page.getByRole("button", { name: "Unlock PDF", exact: true }).click();
  const { bytes } = await download(page, /Download unlocked PDF/);
  expect(Buffer.from(bytes).includes("/Encrypt")).toBe(false);
  expect(await readPdf(bytes)).toHaveLength(1);
});

test("an open PDF and a broken one are explained", async ({ page }) => {
  await page.goto("/unlock-pdf");
  await choose(page, { name: "a.pdf", mimeType: PDF, buffer: await makePdf([{}]) });
  await expect(page.getByText("This PDF isn’t locked")).toBeVisible();
  await page.getByRole("button", { name: "Choose another PDF" }).click();
  await choose(page, { name: "bad.pdf", mimeType: PDF, buffer: Buffer.from("nope") });
  await expect(page.getByText("“bad.pdf” can’t be unlocked")).toBeVisible();
});
