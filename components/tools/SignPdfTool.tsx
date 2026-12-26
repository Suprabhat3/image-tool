"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  Loader2,
  PenLine,
  Plus,
  Trash2,
  Type,
} from "lucide-react";
import FileDrop from "@/components/ui/FileDrop";
import FileLedger from "@/components/ui/FileLedger";
import PdfPreview from "@/components/ui/PdfPreview";
import ResultCard from "@/components/ui/ResultCard";
import { Button } from "@/components/ui/Button";
import { Folder } from "@/components/ui/Folder";
import { ActionPanel, Workspace } from "@/components/ui/Workspace";
import { NumberSlider, Select, TextField } from "@/components/ui/Controls";
import { ConfirmAction, InlineAlert } from "@/components/ui/Feedback";
import SignatureMaker from "@/components/tools/sign/SignatureMaker";
import PageStage from "@/components/tools/sign/PageStage";
import { toast } from "@/components/Toaster";
import { useUnsavedChanges } from "@/hooks/useUnsavedChanges";
import { takeHandoff } from "@/lib/handoff";
import type { SignPdfPreset } from "@/lib/presets";
import {
  MIN_WIDTH,
  boxHeight,
  clampBox,
  inspectForSigning,
  signPdf,
  type Box,
  type Placement,
  type SignInspection,
} from "@/utils/signPdf";
import { textToImage, type Ink, type MarkImage } from "@/utils/signatureImage";
import { downloadFile } from "@/utils/download";
import { formatBytes } from "@/utils/files";

const HREF = "/sign-pdf";
const TEXT_FONT = 'Arial, "Helvetica Neue", Helvetica, sans-serif';
/** Letters are drawn at this size, then placed at TEXT_PT on the page. */
const TEXT_PX = 96;
const TEXT_PT = 12;

interface Mark extends Placement {
  id: string;
  /** Copies of one mark on several pages share a group. */
  group: string;
  name: string;
  isText: boolean;
}

let nextId = 0;
const newId = () => `mark-${++nextId}`;

const today = () => new Date().toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric" });
const pageWord = (n: number) => `${n} ${n === 1 ? "page" : "pages"}`;

export default function SignPdfTool({ preset }: { preset?: SignPdfPreset }) {
  const [file, setFile] = useState<File | null>(null);
  const [info, setInfo] = useState<SignInspection | null>(null);
  const [page, setPage] = useState(0);
  const [marks, setMarks] = useState<Mark[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  // Kept for the next PDF, in this tab's memory only.
  const [signatures, setSignatures] = useState<MarkImage[]>([]);
  const [ink, setInk] = useState<Ink>("black");
  const [panel, setPanel] = useState<"signature" | "text" | null>("signature");
  const [text, setText] = useState("");
  const [working, setWorking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<File | null>(null);
  const [downloaded, setDownloaded] = useState(false);
  const stageRef = useRef<HTMLDivElement>(null);
  const loadId = useRef(0);
  const justPlaced = useRef<string | null>(null);

  useUnsavedChanges((!!file && !result) || (!!result && !downloaded));

  const loadFile = useCallback(async (files: File[]) => {
    const f = files[0];
    if (!f) return;
    const id = ++loadId.current;
    setFile(f);
    setInfo(null);
    setMarks([]);
    setSelected(null);
    setPage(0);
    setResult(null);
    setError(null);
    const inspection = await inspectForSigning(f);
    if (id !== loadId.current) return;
    setInfo(inspection);
    if (inspection.problem) toast(`“${f.name}” can’t be opened.`);
  }, []);

  useEffect(() => {
    const handed = takeHandoff(HREF);
    if (handed.length) void loadFile(handed);
  }, [loadFile]);

  // Focus a new mark once it is on the page, so arrow keys work on it straight away.
  useEffect(() => {
    if (!justPlaced.current) return;
    const el = stageRef.current?.querySelector<HTMLElement>(`[data-mark="${justPlaced.current}"]`);
    if (!el) return;
    justPlaced.current = null;
    el.focus({ preventScroll: true });
    el.scrollIntoView({ block: "center" });
  }, [marks]);

  const size = info?.sizes[page];
  const current = marks.find((m) => m.id === selected && m.page === page) ?? null;
  const copies = current ? marks.filter((m) => m.group === current.group).length : 0;

  /** Put a picture on the page in view, select it, and bring it into sight. */
  const place = (image: MarkImage, name: string, isText: boolean) => {
    if (!size) return;
    const aspect = image.width / image.height;
    const w = isText
      ? (image.width * (TEXT_PT / TEXT_PX)) / size.width
      : // About 5 cm on A4; tall signatures are limited by height instead.
        Math.min(0.26, (0.1 * size.height * aspect) / size.width);
    // Start below what is already on the page, or back at the middle when that runs off the end.
    const below = Math.max(
      0.4,
      ...marks.filter((m) => m.page === page).map((m) => m.y + boxHeight(m.w, m.aspect, size) + 0.02),
    );
    const y = below + boxHeight(w, aspect, size) <= 1 ? below : 0.4;
    const id = newId();
    const box = clampBox({ x: 0.12, y, w }, aspect, size);
    setMarks((all) => [...all, { ...box, id, group: id, page, png: image.png, aspect, name, isText }]);
    setSelected(id);
    justPlaced.current = id;
  };

  const addText = async () => {
    const value = text.trim();
    if (!value) return;
    try {
      const image = await textToImage(value, TEXT_FONT, ink, TEXT_PX);
      if (!image) return;
      setPanel(null);
      setText("");
      place(image, `Text: ${value}`, true);
    } catch (err) {
      console.error(err);
      toast("The text couldn’t be added. Try again.");
    }
  };

  const update = (id: string, box: Box) =>
    setMarks((all) => all.map((m) => (m.id === id ? { ...m, ...box } : m)));

  const removeWhere = (gone: (m: Mark) => boolean, message: string) => {
    const removed = marks.filter(gone);
    if (!removed.length) return;
    setMarks((all) => all.filter((m) => !removed.some((r) => r.id === m.id)));
    toast(message, "info", { label: "Undo", onClick: () => setMarks((all) => [...all, ...removed]) });
  };

  const copyToAll = (mark: Mark) => {
    if (!info) return;
    const has = new Set(marks.filter((m) => m.group === mark.group).map((m) => m.page));
    const added = info.sizes.flatMap((pageSize, i) =>
      has.has(i) ? [] : [{ ...mark, ...clampBox(mark, mark.aspect, pageSize), id: newId(), page: i }],
    );
    setMarks((all) => [...all, ...added]);
    toast(`Added to ${pageWord(added.length)} more.`, "success");
  };

  const apply = async () => {
    if (!file || !marks.length) return;
    setWorking(true);
    setError(null);
    try {
      setResult(await signPdf(file, marks));
      setDownloaded(false);
    } catch (err) {
      console.error(err);
      const msg = "The signed PDF couldn’t be made. The PDF may be damaged, or too large for this device’s memory. Close other tabs and retry, or open the PDF and save a new copy.";
      setError(msg);
      toast(msg);
    } finally {
      setWorking(false);
    }
  };

  const reset = () => {
    loadId.current++;
    setFile(null);
    setInfo(null);
    setMarks([]);
    setSelected(null);
    setPage(0);
    setResult(null);
    setError(null);
    setDownloaded(false);
    setPanel(signatures.length ? null : "signature");
  };

  const markedPages = [...new Set(marks.map((m) => m.page + 1))].sort((a, b) => a - b);

  /* ---------------------------- Result ---------------------------- */
  if (file && result) {
    return (
      <ResultCard
        title={marks.every((m) => m.isText) ? "Your PDF is ready" : "Your PDF is signed"}
        summary={
          markedPages.length > 6
            ? `Added to ${pageWord(markedPages.length)}.`
            : `Added to page${markedPages.length === 1 ? "" : "s"} ${markedPages.join(", ")}.`
        }
        primary={
          <Button
            size="lg"
            onClick={() => {
              downloadFile(result);
              setDownloaded(true);
            }}
          >
            <Download aria-hidden className="size-5" />
            Download signed PDF
            <span className="font-type text-sm font-bold text-white/80 tabular">· {formatBytes(result.size)}</span>
          </Button>
        }
        secondary={
          <>
            <Button variant="secondary" onClick={() => setResult(null)}>
              Keep editing
            </Button>
            <ConfirmAction
              label="Sign another PDF"
              confirmLabel="Clear this PDF"
              question={downloaded ? "This PDF will be cleared from the page." : "You haven’t downloaded the signed PDF yet."}
              onConfirm={reset}
            />
          </>
        }
      >
        <PdfPreview file={result} label="Signed PDF" maxPages={12} />
      </ResultCard>
    );
  }

  /* ---------------------------- Empty ----------------------------- */
  if (!file) {
    return (
      <Folder tab="Sign PDF" drawer="pdf">
        <FileDrop
          accept={["pdf"]}
          onFiles={loadFile}
          title="Drop the PDF to sign"
          hint="Draw, type or photograph your signature next."
          buttonLabel="Choose a PDF"
          largeFileMB={80}
        />
      </Folder>
    );
  }

  const status = !info
    ? "Checking…"
    : info.problem === "encrypted"
      ? "Locked"
      : info.problem
        ? "Can’t open"
        : pageWord(info.pages);

  const ledger = (
    <FileLedger
      caption="PDF to sign"
      items={[{ id: "src", name: file.name, size: file.size, status, statusTone: info?.problem ? "error" : "neutral" }]}
      onRemove={working || marks.length ? undefined : reset}
    />
  );

  if (!info || info.problem || !size) {
    return (
      <Folder tab="Sign PDF" drawer="pdf">
        <div className="space-y-6">
          {ledger}
          {info && (
            <InlineAlert title={`“${file.name}” can’t be signed`}>
              {info.problem === "encrypted"
                ? "It’s password-protected. Open it, save a copy without a password (Print to PDF works), then choose that copy."
                : "It doesn’t open as a PDF. It may be damaged or only partly downloaded. Try downloading it again. If it’s very large, this device may not have enough memory to open it."}
            </InlineAlert>
          )}
        </div>
      </Folder>
    );
  }

  /* ---------------------------- Signing --------------------------- */
  const nudge = (dx: number, dy: number) =>
    current && update(current.id, clampBox({ x: current.x + dx, y: current.y + dy, w: current.w }, current.aspect, size));

  return (
    <Folder tab="Sign PDF" drawer="pdf">
      <Workspace
        aside={
          <>
            <ActionPanel
              title="Your signed PDF"
              summary={[
                { label: "Pages", value: <span className="font-type tabular">{info.pages}</span> },
                { label: "Signatures", value: <span className="font-type tabular">{marks.filter((m) => !m.isText).length}</span> },
                { label: "Dates and text", value: <span className="font-type tabular">{marks.filter((m) => m.isText).length}</span> },
              ]}
              status={
                working ? (
                  <p role="status" className="text-sm text-ink-2">
                    Adding your signature on this device…
                  </p>
                ) : (
                  !marks.length && <p className="text-sm text-ink-3">Place a signature, date or text on a page first.</p>
                )
              }
            >
              <Button size="lg" onClick={apply} disabled={working || !marks.length}>
                {working ? <Loader2 aria-hidden className="size-5 animate-spin" /> : <PenLine aria-hidden className="size-5" />}
                {working ? "Making the PDF…" : "Finish PDF"}
              </Button>
            </ActionPanel>
            {marks.length > 0 && (
              <ConfirmAction
                label="Start over"
                confirmLabel="Clear this PDF"
                question="Everything you placed will be cleared."
                onConfirm={reset}
              />
            )}
          </>
        }
      >
        {ledger}

        {info.digitallySigned && (
          <InlineAlert tone="info" title="This PDF already has a digital signature">
            Adding anything to it makes that earlier signature show as invalid. If the other person needs it to stay valid,
            ask them how they want you to sign.
          </InlineAlert>
        )}

        {/* What to add */}
        <div className="space-y-4">
          {panel !== "signature" && (
            <div className="flex flex-wrap items-center gap-2">
              {signatures.map((s, i) => (
                <button
                  key={s.png}
                  type="button"
                  disabled={working}
                  aria-label={`Place ${signatures.length > 1 ? `signature ${i + 1}` : "your signature"} on page ${page + 1}`}
                  onClick={() => place(s, "Signature", false)}
                  className="target flex h-14 max-w-44 items-center gap-2 rounded-md border border-rule-strong bg-white px-3 hover:border-ink"
                >
                  <Plus aria-hidden className="size-4 shrink-0 text-ink-3" />
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={s.png} alt="" className="max-h-10 min-w-0 object-contain" />
                </button>
              ))}
              <Button variant="secondary" disabled={working} onClick={() => setPanel("signature")}>
                <PenLine aria-hidden className="size-4" /> {signatures.length ? "New signature" : "Signature"}
              </Button>
              <Button
                variant="secondary"
                disabled={working}
                onClick={() => {
                  setText(today());
                  setPanel("text");
                }}
              >
                <CalendarDays aria-hidden className="size-4" /> Date
              </Button>
              <Button
                variant="secondary"
                disabled={working}
                onClick={() => {
                  setText("");
                  setPanel("text");
                }}
              >
                <Type aria-hidden className="size-4" /> Text
              </Button>
            </div>
          )}

          {panel === "signature" && (
            <SignatureMaker
              start={preset?.start}
              ink={ink}
              onInk={setInk}
              onDone={(image) => {
                setSignatures((all) => [...all, image]);
                setPanel(null);
                place(image, "Signature", false);
              }}
              onCancel={() => setPanel(null)}
            />
          )}

          {panel === "text" && (
            <form
              className="space-y-4 rounded-md border border-rule bg-paper p-4"
              onSubmit={(e) => {
                e.preventDefault();
                void addText();
              }}
            >
              <TextField
                label="Text to add"
                value={text}
                onChange={(e) => setText(e.target.value)}
                maxLength={120}
                autoFocus
                help="A date, your name, a place: anything on one line."
              />
              <div className="flex flex-wrap gap-2">
                <Button type="submit" disabled={!text.trim()}>
                  Add to page {page + 1}
                </Button>
                <Button variant="quiet" onClick={() => setPanel(null)}>
                  Cancel
                </Button>
              </div>
            </form>
          )}
        </div>

        {/* The page */}
        <div ref={stageRef} className="space-y-3">
          {info.pages > 1 && (
            <div className="flex items-end justify-between gap-2">
              <Button variant="secondary" aria-label="Previous page" disabled={page === 0} onClick={() => setPage(page - 1)}>
                <ChevronLeft aria-hidden className="size-5" />
              </Button>
              <div className="w-full max-w-56">
                <Select
                  label="Page"
                  value={String(page)}
                  onChange={(v) => setPage(Number(v))}
                  options={info.sizes.map((_, i) => ({
                    value: String(i),
                    label: `${i + 1} of ${info.pages}${markedPages.includes(i + 1) ? " (signed)" : ""}`,
                  }))}
                />
              </div>
              <Button
                variant="secondary"
                aria-label="Next page"
                disabled={page === info.pages - 1}
                onClick={() => setPage(page + 1)}
              >
                <ChevronRight aria-hidden className="size-5" />
              </Button>
            </div>
          )}

          <PageStage
            file={file}
            page={page}
            size={size}
            items={marks.filter((m) => m.page === page)}
            selected={selected}
            onSelect={setSelected}
            onChange={update}
            onRemove={(id) => removeWhere((m) => m.id === id, "Removed from the page.")}
            disabled={working}
          />

          {current && !working ? (
            <div role="group" aria-label={`Adjust ${current.name}`} className="space-y-4 rounded-md border border-rule p-4">
              <NumberSlider
                label="Size"
                value={Math.round(current.w * 100)}
                onChange={(v) => update(current.id, clampBox({ x: current.x, y: current.y, w: v / 100 }, current.aspect, size))}
                min={Math.round(MIN_WIDTH * 100)}
                max={100}
                unit="%"
                help="Share of the page’s width."
              />
              <div className="flex flex-wrap items-center gap-2">
                <div role="group" aria-label="Move" className="flex gap-1">
                  <Button variant="secondary" size="sm" aria-label="Move left" onClick={() => nudge(-0.01, 0)}>
                    <ArrowLeft aria-hidden className="size-4" />
                  </Button>
                  <Button variant="secondary" size="sm" aria-label="Move up" onClick={() => nudge(0, -0.01)}>
                    <ArrowUp aria-hidden className="size-4" />
                  </Button>
                  <Button variant="secondary" size="sm" aria-label="Move down" onClick={() => nudge(0, 0.01)}>
                    <ArrowDown aria-hidden className="size-4" />
                  </Button>
                  <Button variant="secondary" size="sm" aria-label="Move right" onClick={() => nudge(0.01, 0)}>
                    <ArrowRight aria-hidden className="size-4" />
                  </Button>
                </div>
                {info.pages > 1 && copies < info.pages && (
                  <Button variant="secondary" size="sm" onClick={() => copyToAll(current)}>
                    <Copy aria-hidden className="size-4" /> Put on every page
                  </Button>
                )}
                {copies > 1 && (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() =>
                      removeWhere((m) => m.group === current.group && m.id !== current.id, "Removed from the other pages.")
                    }
                  >
                    Keep on this page only
                  </Button>
                )}
                <Button
                  variant="danger"
                  size="sm"
                  onClick={() => removeWhere((m) => m.id === current.id, "Removed from the page.")}
                >
                  <Trash2 aria-hidden className="size-4" /> Remove
                </Button>
              </div>
            </div>
          ) : (
            marks.some((m) => m.page === page) && (
              <p className="text-sm text-ink-3">Select something you placed to move, resize or remove it.</p>
            )
          )}
        </div>

        {error && <InlineAlert>{error}</InlineAlert>}
      </Workspace>
    </Folder>
  );
}
