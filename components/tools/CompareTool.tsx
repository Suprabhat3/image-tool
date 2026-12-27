"use client";

import React, { useEffect, useState } from "react";
import { X } from "lucide-react";
import FileDrop from "@/components/ui/FileDrop";
import { Folder } from "@/components/ui/Folder";
import { ButtonLink } from "@/components/ui/Button";
import { ConfirmAction, InlineAlert } from "@/components/ui/Feedback";
import CompareSlider from "@/components/CompareSlider";
import { formatBytes, percentSaved } from "@/utils/files";
import { handOff, takeHandoff } from "@/lib/handoff";
import { useUnsavedChanges } from "@/hooks/useUnsavedChanges";
import { toast } from "@/components/Toaster";

interface Slot {
  file: File;
  url: string;
  width: number;
  height: number;
}

function loadSlot(file: File): Promise<Slot> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => resolve({ file, url, width: img.naturalWidth, height: img.naturalHeight });
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error(file.name));
    };
    img.src = url;
  });
}

function SlotView({
  label,
  slot,
  onFiles,
  onClear,
  hint,
  multiple,
}: {
  label: string;
  slot: Slot | null;
  onFiles: (files: File[]) => void;
  onClear: () => void;
  hint: string;
  multiple?: boolean;
}) {
  return (
    <div>
      <h2 className="mb-2 font-type text-sm font-bold uppercase tracking-wide text-ink">{label}</h2>
      {slot ? (
        <div className="flex items-center gap-3 border-y border-rule py-2.5">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={slot.url} alt="" className="size-11 shrink-0 sm:size-14 rounded-sm border border-rule bg-paper object-cover" />
          <div className="min-w-0 flex-1">
            <p className="line-clamp-4 font-type text-sm font-bold text-ink [overflow-wrap:anywhere]" title={slot.file.name}>
              {slot.file.name}
            </p>
            <p className="font-type text-sm text-ink-3 tabular">
              {formatBytes(slot.file.size)} · {slot.width} × {slot.height} px
            </p>
          </div>
          <button
            type="button"
            onClick={onClear}
            aria-label={`Remove ${label.toLowerCase()} image`}
            className="target grid shrink-0 place-items-center rounded-md border border-transparent text-ink-3 hover:border-stamp/50 hover:text-stamp focus-visible:border-stamp focus-visible:text-stamp"
          >
            <X aria-hidden className="size-4" />
          </button>
        </div>
      ) : (
        <FileDrop accept={["image"]} multiple={multiple} compact onFiles={onFiles} title={`Add the ${label.toLowerCase()}`} hint={hint} buttonLabel="Choose" />
      )}
    </div>
  );
}

export default function CompareTool() {
  const [original, setOriginal] = useState<Slot | null>(null);
  const [edited, setEdited] = useState<Slot | null>(null);
  const [error, setError] = useState<string | null>(null);

  useUnsavedChanges(!!(original || edited));

  const fill = async (files: File[], into: "original" | "edited") => {
    setError(null);
    try {
      const slots = await Promise.all(files.slice(0, 2).map(loadSlot));
      if (into === "original") {
        setOriginal(slots[0]);
        if (slots[1]) setEdited(slots[1]);
      } else {
        setEdited(slots[0]);
      }
    } catch (e) {
      const msg = `We couldn’t open “${(e as Error).message}”. Try a JPG, PNG or WebP image.`;
      setError(msg);
      toast(msg, "error");
    }
  };

  useEffect(() => {
    const waiting = takeHandoff("/compare");
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time read of files handed over from another page
    if (waiting.length) fill(waiting, "original");
  }, []);

  useEffect(() => () => void (original && URL.revokeObjectURL(original.url)), [original]);
  useEffect(() => () => void (edited && URL.revokeObjectURL(edited.url)), [edited]);

  const sizeDiff = original && edited ? percentSaved(original.file.size, edited.file.size) : 0;
  const sameShape =
    original && edited && Math.abs(original.width / original.height - edited.width / edited.height) < 0.01;

  return (
    <Folder tab="Compare images" drawer="image">
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <SlotView
          label="Original"
          slot={original}
          onFiles={(f) => fill(f, "original")}
          onClear={() => setOriginal(null)}
          multiple={!original && !edited}
          hint={!edited ? "Or choose both images at once" : "The version before changes"}
        />
        <SlotView
          label="Edited"
          slot={edited}
          onFiles={(f) => fill(f, "edited")}
          onClear={() => setEdited(null)}
          hint="The compressed or edited version"
        />
      </div>

      {error && <InlineAlert className="mt-4">{error}</InlineAlert>}

      {original && !edited && (
        <p className="mt-4 text-sm text-ink-3">
          No edited version yet?{" "}
          <ButtonLink
            href="/image-editor"
            variant="quiet"
            size="sm"
            className="underline"
            onClick={() => handOff([original.file], "/image-editor")}
          >
            Compress it in the Image editor
          </ButtonLink>
        </p>
      )}

      {original && edited && (
        <div className="mt-6 space-y-4">
          <CompareSlider beforeUrl={original.url} afterUrl={edited.url} beforeLabel="Original" afterLabel="Edited" />
          <p className="text-sm text-ink-3">
            Drag the handle, or focus it and use the arrow keys, to see where the two differ.
          </p>
          <dl className="flex flex-wrap gap-x-8 gap-y-2 border-t border-rule pt-4 font-type">
            <div>
              <dt className="text-xs uppercase tracking-wider text-ink-3">Original</dt>
              <dd className="text-lg font-bold text-ink-2 tabular">{formatBytes(original.file.size)}</dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-wider text-ink-3">Edited</dt>
              <dd className="text-lg font-bold text-ink tabular">{formatBytes(edited.file.size)}</dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-wider text-ink-3">Difference</dt>
              <dd className="text-lg font-bold text-ink tabular">
                {sizeDiff > 0 ? `${sizeDiff}% smaller` : sizeDiff < 0 ? `${-sizeDiff}% larger` : "same size"}
              </dd>
            </div>
          </dl>
          {!sameShape && (
            <InlineAlert tone="info">
              These images have different shapes ({original.width} × {original.height} and {edited.width} × {edited.height}),
              so they won’t line up exactly. Both are fitted inside the frame.
            </InlineAlert>
          )}
          <div className="flex justify-end">
            <ConfirmAction
              label="Clear both"
              confirmLabel="Clear images"
              question="Both images will be removed from this page."
              onConfirm={() => {
                setOriginal(null);
                setEdited(null);
              }}
            />
          </div>
        </div>
      )}
    </Folder>
  );
}
