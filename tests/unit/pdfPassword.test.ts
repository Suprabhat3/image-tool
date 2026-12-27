import { PDFDocument } from "pdf-lib";
import { describe, expect, it } from "vitest";
import { MAX_PASSWORD_BYTES, passwordProblem, protectAttempts, unlockAttempts } from "@/utils/pdfPassword";
import { makePdf, makeRestrictedPdf, qpdf } from "../fixtures";
import { readPdf } from "../readPdf";

const lock = async (pdf: Uint8Array, password: string) => (await qpdf(pdf, ...protectAttempts(password)))!;

describe("protecting a PDF", () => {
  it.each(["correct horse", "पासवर्ड १२३", "naïve€", "--decrypt", "@file", 'quote " and \\ slash'])("%s opens it, nothing else does", async (password) => {
    const locked = await lock(await makePdf([{}, {}]), password);
    expect((await readPdf(locked, password)).map((p) => p.text)).toEqual(["Page 1", "Page 2"]);
    await expect(readPdf(locked)).rejects.toThrow(/password/i);
    await expect(readPdf(locked, "wrong")).rejects.toThrow(/password/i);
    // The page text must not be readable in the raw file.
    await expect(PDFDocument.load(locked)).rejects.toThrow(/encrypted/i);
  });

  it("treats a letter plus accent the same as one accented letter", async () => {
    const locked = await lock(await makePdf([{}]), "cafe\u0301");
    expect(await readPdf(locked, "caf\u00e9")).toHaveLength(1);
  });

  it("refuses an empty password and one a PDF would cut short", () => {
    expect(passwordProblem("")).toBeTruthy();
    expect(passwordProblem("क".repeat(43))).toBeTruthy();
    expect(passwordProblem("x".repeat(MAX_PASSWORD_BYTES))).toBeNull();
  });
});

describe("unlocking a PDF", () => {
  it("gives back an open copy with its form fields", async () => {
    const pdf = await PDFDocument.create();
    const field = pdf.getForm().createTextField("name");
    field.setText("Asha");
    field.addToPage(pdf.addPage());
    const locked = await lock(await pdf.save(), "पास é1");
    const open = await qpdf(locked, ...unlockAttempts("पास é1"));
    expect((await PDFDocument.load(open!)).getForm().getTextField("name").getText()).toBe("Asha");
  });

  it("fails with a wrong password", async () => {
    const locked = await lock(await makePdf([{}]), "right");
    expect(await qpdf(locked, ...unlockAttempts("wrong"))).toBeNull();
  });

  it("handles accented passwords in older PDFs", async () => {
    const old = await qpdf(await makePdf([{}]), [
      "--allow-weak-crypto", "--password-mode=hex-bytes",
      "--encrypt", "--user-password=e931", "--owner-password=6f", "--bits=128", "--use-aes=y", "--",
    ]);
    const open = await qpdf(old!, ...unlockAttempts("é1"));
    expect(await readPdf(open!)).toHaveLength(1);
  });

  it("removes limits without a password", async () => {
    const open = await qpdf(await makeRestrictedPdf(await makePdf([{}])), ...unlockAttempts(""));
    expect((await PDFDocument.load(open!)).getPageCount()).toBe(1);
  });
});
