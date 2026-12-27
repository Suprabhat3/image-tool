"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Download, Loader2, LockOpen } from "lucide-react";
import FileDrop from "@/components/ui/FileDrop";
import FileLedger from "@/components/ui/FileLedger";
import PasswordField from "@/components/ui/PasswordField";
import PdfPreview from "@/components/ui/PdfPreview";
import PdfProblem from "@/components/ui/PdfProblem";
import ResultCard from "@/components/ui/ResultCard";
import { Button } from "@/components/ui/Button";
import { Folder } from "@/components/ui/Folder";
import { ActionPanel, Workspace } from "@/components/ui/Workspace";
import { ConfirmAction, InlineAlert } from "@/components/ui/Feedback";
import { toast } from "@/components/Toaster";
import { useUnsavedChanges } from "@/hooks/useUnsavedChanges";
import { handOff, handoffOrigin, takeHandoff } from "@/lib/handoff";
import { getTool } from "@/lib/tools-config";
import { inspectLock, unlockPdf, type LockInfo } from "@/utils/pdfPassword";
import { inspectForSigning } from "@/utils/signPdf";
import { downloadFile } from "@/utils/download";
import { formatBytes } from "@/utils/files";

const HREF = "/unlock-pdf";

const STATUS: Record<LockInfo["state"], string> = {
  open: "Not locked",
  restricted: "Restricted",
  password: "Locked",
  unsupported: "Can’t unlock",
  unreadable: "Can’t open",
};

export default function UnlockPdfTool() {
  const router = useRouter();
  const [file, setFile] = useState<File | null>(null);
  const [lock, setLock] = useState<LockInfo | null>(null);
  // In this tab's memory only.
  const [password, setPassword] = useState("");
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ file: File; signed: boolean } | null>(null);
  const [downloaded, setDownloaded] = useState(false);
  /** The tool that sent the PDF here because it was locked. */
  const [cameFrom, setCameFrom] = useState<string | null>(null);
  const field = useRef<HTMLInputElement>(null);

  useUnsavedChanges(!!file && !downloaded);

  const reset = useCallback(() => {
    setFile(null);
    setLock(null);
    setPassword("");
    setFieldError(null);
    setError(null);
    setResult(null);
    setDownloaded(false);
    setCameFrom(null);
  }, []);

  const loadFile = useCallback(
    async (files: File[]) => {
      if (!files[0]) return;
      reset();
      setFile(files[0]);
      setLock(await inspectLock(files[0]));
    },
    [reset],
  );

  useEffect(() => {
    const handed = takeHandoff(HREF);
    if (!handed.length) return;
    void loadFile(handed);
    setCameFrom(handoffOrigin(HREF));
  }, [loadFile]);

  const needsPassword = lock?.state === "password";

  const unlock = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!file || working) return;
    const refuse = (message: string) => {
      setFieldError(message);
      field.current?.focus();
    };
    setFieldError(null);
    setError(null);
    if (needsPassword && !password) return refuse("Type the password that opens this PDF.");

    setWorking(true);
    try {
      if (needsPassword && (await inspectLock(file, password)).state === "password") {
        return refuse("That password doesn’t open this PDF. Check capital letters and spaces, then try again.");
      }
      const unlocked = await unlockPdf(file, needsPassword ? password : "");
      setResult({ file: unlocked, signed: (await inspectForSigning(unlocked)).digitallySigned });
      setDownloaded(false);
    } catch (err) {
      console.error(err);
      const msg =
        "This PDF couldn’t be unlocked. It may be damaged, or too large for this device’s memory. Close other tabs and retry.";
      setError(msg);
      toast(msg);
    } finally {
      setWorking(false);
    }
  };

  /* ---------------------------- Result ---------------------------- */
  if (file && result) {
    const next = cameFrom ? getTool(cameFrom) : undefined;
    return (
      <ResultCard
        title="Your PDF is unlocked"
        summary="The new copy opens without a password and has no limits on printing, copying or editing. Your original is still locked."
        primary={
          <Button
            size="lg"
            onClick={() => {
              downloadFile(result.file);
              setDownloaded(true);
            }}
          >
            <Download aria-hidden className="size-5" />
            Download unlocked PDF
            <span className="font-type text-sm font-bold text-white/80 tabular">· {formatBytes(result.file.size)}</span>
          </Button>
        }
        secondary={
          <>
            {next && (
              <Button
                variant="secondary"
                onClick={() => {
                  handOff([result.file], next.href);
                  router.push(next.href);
                }}
              >
                Continue to {next.title}
                <ArrowRight aria-hidden className="size-4" />
              </Button>
            )}
            <ConfirmAction
              label="Unlock another PDF"
              confirmLabel="Clear this PDF"
              question={downloaded ? "This PDF will be cleared." : "You haven’t downloaded the unlocked PDF yet."}
              onConfirm={reset}
            />
          </>
        }
      >
        <div className="space-y-4">
          {result.signed && (
            <InlineAlert tone="info" title="This PDF has a digital signature">
              Unlocking changes the file, so that signature will show as invalid in the new copy. Keep the original.
            </InlineAlert>
          )}
          <PdfPreview file={result.file} label={result.file.name} />
        </div>
      </ResultCard>
    );
  }

  /* ---------------------------- Empty ----------------------------- */
  if (!file) {
    return (
      <Folder tab="Unlock" drawer="pdf">
        <FileDrop
          accept={["pdf"]}
          onFiles={loadFile}
          title="Drop the PDF you want to unlock"
          hint="If it needs a password to open, you’ll have to know it."
          buttonLabel="Choose a PDF"
          largeFileMB={80}
        />
      </Folder>
    );
  }

  /* ---------------------------- Working --------------------------- */
  const failed = lock?.state === "unreadable" || lock?.state === "unsupported";
  const ledger = (
    <FileLedger
      caption="PDF to unlock"
      items={[
        {
          id: "src",
          name: file.name,
          size: file.size,
          status: lock ? STATUS[lock.state] : "Checking…",
          statusTone: failed ? "error" : "neutral",
        },
      ]}
      onRemove={working ? undefined : reset}
    />
  );

  if (!lock || failed || lock.state === "open") {
    return (
      <Folder tab="Unlock" drawer="pdf">
        <div className="space-y-6">
          {ledger}
          {lock?.state === "unreadable" && <PdfProblem file={file} problem="unreadable" cant="can’t be unlocked" from={HREF} />}
          {lock?.state === "unsupported" && (
            <InlineAlert title={`“${file.name}” can’t be unlocked`}>
              It isn’t locked with a password. It may be tied to a certificate, an account or a reading app. Ask whoever sent it
              for a copy you can open.
            </InlineAlert>
          )}
          {lock?.state === "open" && (
            <InlineAlert
              tone="success"
              title="This PDF isn’t locked"
              action={
                <Button variant="secondary" size="sm" onClick={reset}>
                  Choose another PDF
                </Button>
              }
            >
              It opens without a password and has no limits on printing, copying or editing, so there’s nothing to remove.
            </InlineAlert>
          )}
        </div>
      </Folder>
    );
  }

  return (
    <Folder tab="Unlock" drawer="pdf">
      <form onSubmit={unlock} noValidate>
        <Workspace
          aside={
            <ActionPanel
              title="Your unlocked PDF"
              summary={[
                { label: "Now", value: needsPassword ? "Needs a password" : "Limits what you can do" },
                { label: "After", value: "Opens freely" },
              ]}
              status={working && <p role="status" className="text-sm text-ink-2">Unlocking your PDF on this device…</p>}
            >
              <Button size="lg" type="submit" disabled={working}>
                {working ? <Loader2 aria-hidden className="size-5 animate-spin" /> : <LockOpen aria-hidden className="size-5" />}
                {working ? "Unlocking…" : "Unlock PDF"}
              </Button>
            </ActionPanel>
          }
        >
          {ledger}

          {needsPassword ? (
            <PasswordField
              ref={field}
              label="Password for this PDF"
              name="pdf-password"
              value={password}
              onValue={(v) => {
                setPassword(v);
                setFieldError(null);
              }}
              error={fieldError}
              autoComplete="off"
              enterKeyHint="done"
              help="Banks and government offices often use your birth date, an ID number or part of your name. The message that came with the file usually says which."
            />
          ) : (
            <>
              <InlineAlert tone="info" title="No password needed">
                This PDF opens freely, but it’s set to limit printing, copying or editing. You can remove those limits.
              </InlineAlert>
              <PdfPreview file={file} label="Your pages" maxPages={8} strip />
            </>
          )}

          <p className="text-sm text-ink-3">Only unlock PDFs that are yours, or that you have permission to change.</p>

          {error && <InlineAlert>{error}</InlineAlert>}
        </Workspace>
      </form>
    </Folder>
  );
}
