import { describe, expect, it } from "vitest";
import { downloadName, outputName } from "@/utils/fileNames";

const at = (s: number) => new Date(2099, 0, 5, 9, 7, s).getTime();

describe("file names", () => {
  it("says what was done, keeping the visitor's name", () => {
    expect(outputName("Invoice v1.2.pdf", "merged", "pdf")).toBe("Invoice v1.2_merged.pdf");
    expect(outputName(".pdf", "merged", "pdf")).toBe("file_merged.pdf");
  });

  it("adds the time, and differs even within one second", () => {
    expect(downloadName("a_merged.pdf", at(3))).toBe("a_merged_2099-01-05_090703.pdf");
    expect(downloadName("a_merged.pdf", at(3))).toBe("a_merged_2099-01-05_090704.pdf");
    expect(downloadName("no ending", at(9))).toBe("no ending_2099-01-05_090709");
  });

  it("drops its own earlier time, but never a date the visitor's file came with", () => {
    expect(downloadName("a_merged_2026-12-27_143205_compressed.pdf", at(20))).toBe("a_merged_compressed_2099-01-05_090720.pdf");
    expect(downloadName("a_pages_1-3_2026-12-27_143205_signed.pdf", at(21))).toBe("a_pages_1-3_signed_2099-01-05_090721.pdf");
    expect(downloadName("scan_2026-12-14_102345_merged.pdf", at(22))).toBe("scan_2026-12-14_102345_merged_2099-01-05_090722.pdf");
  });

  it("keeps long names, in any script, within what devices allow", () => {
    const name = downloadName(`${"बैंक विवरण ".repeat(30)}_page_12.pdf`, at(30));
    expect(new TextEncoder().encode(name).length).toBeLessThanOrEqual(255);
    expect(name).toMatch(/_page_12_2099-01-05_090730\.pdf$/);
    expect(name).not.toContain("\ufffd");
  });
});
