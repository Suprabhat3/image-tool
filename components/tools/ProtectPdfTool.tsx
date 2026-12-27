"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { Download, Loader2, Lock } from "lucide-react";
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
import { takeHandoff } from "@/lib/handoff";
import { passwordProblem, protectPdf } from "@/utils/pdfPassword";
import { inspectForSigning, type SignInspection } from "@/utils/signPdf";
import { downloadFile } from "@/utils/download";
import { formatBytes } from "@/utils/files";

const HREF = "/protect-pdf";

export default function ProtectPdfTool() {
  const [file, setFile] = useState<File | null>(null);
  const [info, setInfo] = useState<SignInspection | null>(null);
  // In this tab's memory only.
  const [password, setPassword] = useState("");
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<File | null>(null);
  const [downloaded, setDownloaded] = useState(false);
  const [reveal, setReveal] = useState(false);
  const field = useRef<HTMLInputElement>(null);

  useUnsavedChanges(!!file && !downloaded);

  const reset = useCallback(() => {
    setFile(null);
    setInfo(null);
    setPassword("");
    setFieldError(null);
    setError(null);
    setResult(null);
    setDownloaded(false);
    setReveal(false);
  }, []);

  const loadFile = useCallback(
    async (files: File[]) => {
      if (!files[0]) return;
      reset();
      setFile(files[0]);
      setInfo(await inspectForSigning(files[0]));
    },
    [reset],
  );

  useEffect(() => {
    const handed = takeHandoff(HREF);
    if (handed.length) void loadFile(handed);
  }, [loadFile]);

  const protect = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!file || working) return;
    const problem = passwordProblem(password);
    setFieldError(problem);
    if (problem) {
      field.current?.focus();
      return;
    }
    setWorking(true);
    setError(null);
    try {
      setResult(await protectPdf(file, password));
      setDownloaded(false);
      setReveal(false);
    } catch (err) {
      console.error(err);
      const msg =
        "This PDF couldn’t be protected. It may be damaged, or too large for this device’s memory. Close other tabs and retry.";
      setError(msg);
      toast(msg);
    } finally {
      setWorking(false);
    }
  };

  /* ---------------------------- Result ---------------------------- */
  if (file && result) {
    return (
      <ResultCard
        title="Your PDF is protected"
        summary="The new copy asks for the password every time it’s opened. Your original file hasn’t changed and still opens without one."
        primary={
          <Button
            size="lg"
            onClick={() => {
              downloadFile(result);
              setDownloaded(true);
            }}
          >
            <Download aria-hidden className="size-5" />
            Download protected PDF
            <span className="font-type text-sm font-bold text-white/80 tabular">· {formatBytes(result.size)}</span>
          </Button>
        }
        secondary={
          <>
            <Button variant="secondary" onClick={() => setResult(null)}>
              Change password
            </Button>
            <ConfirmAction
              label="Protect another PDF"
              confirmLabel="Clear this PDF"
              question={downloaded ? "This PDF and its password will be cleared." : "You haven’t downloaded the protected PDF yet."}
              onConfirm={reset}
            />
          </>
        }
      >
        <InlineAlert
          tone="info"
          title="Keep the password safe"
          action={
            <Button variant="secondary" size="sm" aria-pressed={reveal} onClick={() => setReveal((r) => !r)}>
              {reveal ? "Hide password" : "Show password"}
            </Button>
          }
        >
          <p>If it’s lost, nobody can open this copy, including us. Send it separately from the file.</p>
          {reveal && (
            <p className="mt-2 font-type text-base font-bold break-all whitespace-pre-wrap text-ink" data-testid="revealed">
              {password}
            </p>
          )}
        </InlineAlert>
      </ResultCard>
    );
  }

  /* ---------------------------- Empty ----------------------------- */
  if (!file) {
    return (
      <Folder tab="Protect" drawer="pdf">
        <FileDrop
          accept={["pdf"]}
          onFiles={loadFile}
          title="Drop the PDF you want to protect"
          hint="Next, you’ll choose a password for it."
          buttonLabel="Choose a PDF"
          largeFileMB={80}
        />
      </Folder>
    );
  }

  /* ---------------------------- Working --------------------------- */
  const status = !info
    ? "Checking…"
    : info.problem === "encrypted"
      ? "Locked"
      : info.problem
        ? "Can’t open"
        : `${info.pages} ${info.pages === 1 ? "page" : "pages"}`;

  const ledger = (
    <FileLedger
      caption="PDF to protect"
      items={[{ id: "src", name: file.name, size: file.size, status, statusTone: info?.problem ? "error" : "neutral" }]}
      onRemove={working ? undefined : reset}
    />
  );

  if (!info || info.problem) {
    return (
      <Folder tab="Protect" drawer="pdf">
        <div className="space-y-6">
          {ledger}
          {info && <PdfProblem file={file} problem={info.problem} cant="can’t be protected" from={HREF} />}
        </div>
      </Folder>
    );
  }

  return (
    <Folder tab="Protect" drawer="pdf">
      <form onSubmit={protect} noValidate>
        <Workspace
          aside={
            <ActionPanel
              title="Your protected PDF"
              summary={[
                { label: "Pages", value: <span className="font-type tabular">{info.pages}</span> },
                { label: "Encryption", value: "AES, 256-bit" },
              ]}
              status={working && <p role="status" className="text-sm text-ink-2">Locking your PDF on this device…</p>}
            >
              <Button size="lg" type="submit" disabled={working}>
                {working ? <Loader2 aria-hidden className="size-5 animate-spin" /> : <Lock aria-hidden className="size-5" />}
                {working ? "Protecting…" : "Protect PDF"}
              </Button>
            </ActionPanel>
          }
        >
          {ledger}

          <PasswordField
            ref={field}
            label="Password to open the PDF"
            name="pdf-password"
            value={password}
            onValue={(v) => {
              setPassword(v);
              setFieldError(null);
            }}
            error={fieldError}
            autoComplete="new-password"
            enterKeyHint="done"
            help="Longer is safer: use at least 12 characters, or four unrelated words. Short passwords can be guessed by a computer."
          />

          {info.digitallySigned && (
            <InlineAlert tone="info" title="This PDF has a digital signature">
              Adding a password changes the file, so that signature will show as invalid in the protected copy. Keep the original.
            </InlineAlert>
          )}

          <PdfPreview file={file} label="Your pages" maxPages={8} strip />

          {error && <InlineAlert>{error}</InlineAlert>}
        </Workspace>
      </form>
    </Folder>
  );
}
