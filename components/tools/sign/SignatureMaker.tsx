"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { Caveat, Dancing_Script, Great_Vibes } from "next/font/google";
import { Check, Loader2, Undo2 } from "lucide-react";
import FileDrop from "@/components/ui/FileDrop";
import { Button } from "@/components/ui/Button";
import { NumberSlider, Segmented, TextField } from "@/components/ui/Controls";
import { InlineAlert } from "@/components/ui/Feedback";
import { cn } from "@/lib/cn";
import type { SignPdfPreset } from "@/lib/presets";
import {
  INK,
  drawStrokes,
  photoToImage,
  strokesToImage,
  textToImage,
  type Ink,
  type MarkImage,
  type Stroke,
} from "@/utils/signatureImage";

// Self-hosted at build time like every other font: no request to Google, and available offline.
const caveat = Caveat({ subsets: ["latin"], weight: "600", preload: false });
const dancing = Dancing_Script({ subsets: ["latin"], weight: "600", preload: false });
const vibes = Great_Vibes({ subsets: ["latin"], weight: "400", preload: false });

const HANDS = [
  { id: "flowing", label: "Flowing", family: `${vibes.style.fontFamily}, cursive` },
  { id: "classic", label: "Classic", family: `${dancing.style.fontFamily}, cursive` },
  { id: "casual", label: "Casual", family: `${caveat.style.fontFamily}, cursive` },
];

/** Height ÷ width of the drawing pad. */
const PAD_RATIO = 0.42;

type Way = NonNullable<SignPdfPreset["start"]>;

export default function SignatureMaker({
  start = "draw",
  ink,
  onInk,
  onDone,
  onCancel,
}: {
  start?: Way;
  ink: Ink;
  onInk: (ink: Ink) => void;
  onDone: (image: MarkImage) => void;
  onCancel?: () => void;
}) {
  const [way, setWay] = useState<Way>(start);
  const [strokes, setStrokes] = useState<Stroke[]>([]);
  const [name, setName] = useState("");
  const [hand, setHand] = useState(HANDS[0].id);
  const [photo, setPhoto] = useState<File | null>(null);
  const [strength, setStrength] = useState(50);
  const [lifted, setLifted] = useState<{ image: MarkImage | null; failed?: boolean } | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Take the ink off the photo again whenever the photo or a setting changes.
  useEffect(() => {
    if (!photo) return;
    let stale = false;
    const timer = setTimeout(async () => {
      try {
        const image = await photoToImage(photo, ink, strength);
        if (!stale) setLifted({ image });
      } catch {
        if (!stale) setLifted({ image: null, failed: true });
      }
    }, 120);
    return () => {
      stale = true;
      clearTimeout(timer);
    };
  }, [photo, ink, strength]);

  const ready = way === "draw" ? strokes.length > 0 : way === "type" ? name.trim() !== "" : !!lifted?.image;

  const finish = async () => {
    setError(null);
    try {
      const family = HANDS.find((h) => h.id === hand)!.family;
      const image =
        way === "draw"
          ? strokesToImage(strokes, PAD_RATIO, ink)
          : way === "type"
            ? await textToImage(name.trim(), family, ink, 160)
            : (lifted?.image ?? null);
      if (image) onDone(image);
      else setError("That signature came out blank. Try again.");
    } catch (err) {
      console.error(err);
      setError("The signature couldn’t be made. This device may be low on memory. Close other tabs and try again.");
    }
  };

  return (
    <div className="space-y-5 rounded-md border border-rule bg-paper p-4">
      <Segmented<Way>
        label="Make your signature"
        value={way}
        onChange={setWay}
        columns={3}
        options={[
          { value: "draw", label: "Draw" },
          { value: "type", label: "Type" },
          { value: "photo", label: "Photo" },
        ]}
      />

      {way === "draw" && <Pad strokes={strokes} onChange={setStrokes} ink={ink} />}

      {way === "type" && (
        <>
          <TextField
            label="Your name or initials"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={60}
            autoComplete="name"
          />
          <fieldset>
            <legend className="mb-2 text-sm font-bold text-ink">Handwriting</legend>
            <div className="grid gap-2 sm:grid-cols-3">
              {HANDS.map((h) => (
                <label
                  key={h.id}
                  className={cn(
                    "flex min-h-20 cursor-pointer items-center justify-center overflow-hidden rounded-md border bg-white px-4 py-2",
                    "has-[:focus-visible]:outline has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-pdf",
                    hand === h.id ? "border-ink ring-2 ring-ink" : "border-rule-strong hover:border-ink",
                  )}
                >
                  <input
                    type="radio"
                    name="handwriting"
                    aria-label={h.label}
                    checked={hand === h.id}
                    onChange={() => setHand(h.id)}
                    className="sr-only"
                  />
                  <span aria-hidden className="truncate px-1 text-3xl leading-normal" style={{ fontFamily: h.family, color: INK[ink].css }}>
                    {name.trim() || "Your name"}
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
        </>
      )}

      {way === "photo" && (
        <>
          <FileDrop
            accept={["image"]}
            onFiles={(files) => {
              setLifted(null);
              setPhoto(files[0] ?? null);
            }}
            compact={!!photo}
            title={photo ? "Use a different photo" : "Add a photo of your signature"}
            hint={photo ? undefined : "Sign in dark ink on plain paper. The paper is removed for you."}
            buttonLabel="Choose a photo"
          />
          {photo && (
            <>
              <div className="flex h-36 items-center justify-center rounded-md border border-rule bg-white p-3">
                {!lifted ? (
                  <p role="status" className="flex items-center gap-2 text-sm text-ink-3">
                    <Loader2 aria-hidden className="size-5 animate-spin" /> Removing the paper…
                  </p>
                ) : lifted.image ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={lifted.image.png} alt="Your signature with the paper removed" className="max-h-full object-contain" />
                ) : (
                  <p role="alert" className="text-center text-sm text-stamp">
                    {lifted.failed
                      ? "This photo couldn’t be opened. Try another one."
                      : "No ink found. Move the slider up, or try a clearer photo."}
                  </p>
                )}
              </div>
              <NumberSlider
                label="Ink to keep"
                value={strength}
                onChange={(v) => setStrength(Math.min(100, Math.max(0, v)))}
                min={0}
                max={100}
                unit="%"
                help="Move up if thin lines are missing, down if you see smudges."
              />
            </>
          )}
        </>
      )}

      <Segmented<Ink>
        label="Ink"
        value={ink}
        onChange={onInk}
        columns={2}
        options={[
          { value: "black", label: "Black" },
          { value: "blue", label: "Blue" },
        ]}
      />

      {error && <InlineAlert>{error}</InlineAlert>}

      <div className="flex flex-wrap gap-2">
        <Button onClick={finish} disabled={!ready}>
          <Check aria-hidden className="size-5" />
          Use this signature
        </Button>
        {onCancel && (
          <Button variant="quiet" onClick={onCancel}>
            Cancel
          </Button>
        )}
      </div>
    </div>
  );
}

/** The drawing pad: finger, pen or mouse. Typing is the keyboard alternative. */
function Pad({ strokes, onChange, ink }: { strokes: Stroke[]; onChange: (s: Stroke[]) => void; ink: Ink }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const live = useRef<{ id: number; stroke: Stroke } | null>(null);

  const redraw = useCallback(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const width = Math.round(canvas.clientWidth * window.devicePixelRatio);
    const height = Math.round(width * PAD_RATIO);
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    ctx.clearRect(0, 0, width, height);
    drawStrokes(ctx, live.current ? [...strokes, live.current.stroke] : strokes, width, INK[ink].css);
  }, [strokes, ink]);

  useEffect(() => {
    redraw();
    const canvas = canvasRef.current;
    if (!canvas) return;
    const observer = new ResizeObserver(redraw);
    observer.observe(canvas);
    return () => observer.disconnect();
  }, [redraw]);

  const add = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!live.current) return;
    const rect = e.currentTarget.getBoundingClientRect();
    // Fast strokes arrive bundled; use every point so curves stay smooth.
    const events = e.nativeEvent.getCoalescedEvents?.() ?? [];
    for (const p of events.length ? events : [e.nativeEvent]) {
      live.current.stroke.push({ x: (p.clientX - rect.left) / rect.width, y: (p.clientY - rect.top) / rect.width });
    }
    redraw();
  };

  const end = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (live.current?.id !== e.pointerId) return;
    const { stroke } = live.current;
    live.current = null;
    onChange([...strokes, stroke]);
  };

  return (
    <div>
      <div className="relative rounded-md border border-rule-strong bg-white">
        <span aria-hidden className="absolute inset-x-6 bottom-[22%] border-b border-dashed border-rule-strong" />
        <canvas
          ref={canvasRef}
          role="img"
          aria-label={strokes.length ? "Your drawn signature" : "Signature pad. To sign with a keyboard, choose Type."}
          className="relative block w-full cursor-crosshair touch-none select-none"
          style={{ aspectRatio: `1 / ${PAD_RATIO}` }}
          onPointerDown={(e) => {
            if (e.button !== 0 || live.current) return;
            e.currentTarget.setPointerCapture(e.pointerId);
            live.current = { id: e.pointerId, stroke: [] };
            add(e);
          }}
          onPointerMove={(e) => live.current?.id === e.pointerId && add(e)}
          onLostPointerCapture={end}
        />
        {strokes.length === 0 && (
          <span aria-hidden className="pointer-events-none absolute inset-x-6 bottom-[8%] text-sm text-ink-3">
            Sign above the line
          </span>
        )}
      </div>
      <div className="mt-2 flex gap-2">
        <Button variant="quiet" size="sm" disabled={!strokes.length} onClick={() => onChange(strokes.slice(0, -1))}>
          <Undo2 aria-hidden className="size-4" /> Undo stroke
        </Button>
        <Button variant="quiet" size="sm" disabled={!strokes.length} onClick={() => onChange([])}>
          Clear
        </Button>
      </div>
    </div>
  );
}
