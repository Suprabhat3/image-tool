"use client";

import { toast } from "@/components/Toaster";
import React, { useState, useCallback, useEffect } from "react";
import Cropper from "react-easy-crop";
import { Settings, Check, X, RefreshCcw } from "lucide-react";
import { getCroppedImg, compressImage } from "@/utils/imageProcessor";

interface ImageEditorProps {
  file: File;
  onProcess: (original: File, processed: File) => void;
  onCancel: () => void;
}

const EDITOR_TOUR_KEY = "image-tool:editor-tour-seen";

const EDITOR_TOUR_STEPS = [
  {
    id: "overview",
    title: "Welcome to Editor",
    description:
      "This panel lets you crop the image, reduce image size, control quality, and export in your preferred format.",
  },
  {
    id: "aspect",
    title: "Crop Aspect Ratio",
    description:
      "Choose a preset ratio like 1:1, 16:9, or keep Original to frame the image exactly how you want.",
  },
  {
    id: "zoom",
    title: "Zoom Control",
    description:
      "Use zoom to refine the crop. Increase zoom for tight framing, decrease for wider context.",
  },
  {
    id: "size",
    title: "Image Size Reducer",
    description:
      "Target Max Size is your file-size reducer. Lower values produce smaller files for sharing/upload limits.",
  },
  {
    id: "quality",
    title: "Quality Target",
    description:
      "Balance clarity vs compression. Higher quality keeps detail, lower quality reduces file size more.",
  },
  {
    id: "format",
    title: "Output Format",
    description:
      "Pick JPEG for photos, PNG for transparency, or WEBP for modern efficient compression.",
  },
  {
    id: "actions",
    title: "Apply and Save",
    description:
      "When ready, click Apply & Save to generate the optimized image. Use Cancel to start over.",
  },
] as const;

export default function ImageEditor({
  file,
  onProcess,
  onCancel,
}: ImageEditorProps) {
  const [imageSrc, setImageSrc] = useState<string | null>(null);
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [aspect, setAspect] = useState<number | undefined>(undefined);
  const [selectedRatioIndex, setSelectedRatioIndex] = useState<number>(0);
  const [originalAspect, setOriginalAspect] = useState<number | undefined>(
    undefined,
  );
  const [croppedAreaPixels, setCroppedAreaPixels] = useState<any>(null);
  const [cropStyle, setCropStyle] = useState<"cut" | "fill" | "stretch">("cut");

  const [quality, setQuality] = useState(80);
  const [format, setFormat] = useState("image/jpeg");
  const [maxSizeKB, setMaxSizeKB] = useState(500);
  const [isProcessing, setIsProcessing] = useState(false);
  const [tourStepIndex, setTourStepIndex] = useState(-1);

  // Custom pixel-size state
  const [customWidth, setCustomWidth]   = useState("");
  const [customHeight, setCustomHeight] = useState("");
  const [lockAspect, setLockAspect]     = useState(false);
  const [customAspectActive, setCustomAspectActive] = useState(false);

  useEffect(() => {
    const reader = new FileReader();
    reader.addEventListener("load", () => {
      setImageSrc(reader.result?.toString() || null);
      // Determine original aspect ratio
      const img = new Image();
      img.onload = () => {
        const ratio = img.width / img.height;
        setOriginalAspect(ratio);
        setAspect(ratio); // Default to original aspect ratio
        setSelectedRatioIndex(0); // Default to "Original"
      };
      img.src = reader.result?.toString() || "";
    });
    reader.readAsDataURL(file);
  }, [file]);

  useEffect(() => {
    const hasSeenTour = localStorage.getItem(EDITOR_TOUR_KEY) === "1";
    if (!hasSeenTour) {
      setTourStepIndex(0);
    }
  }, []);

  const finishTour = () => {
    localStorage.setItem(EDITOR_TOUR_KEY, "1");
    setTourStepIndex(-1);
  };

  const goToNextTourStep = () => {
    setTourStepIndex((prev) => {
      if (prev >= EDITOR_TOUR_STEPS.length - 1) {
        finishTour();
        return -1;
      }
      return prev + 1;
    });
  };

  const isTourActive = tourStepIndex >= 0;
  const activeTourStep = isTourActive ? EDITOR_TOUR_STEPS[tourStepIndex] : null;
  const isStepHighlighted = (id: (typeof EDITOR_TOUR_STEPS)[number]["id"]) =>
    isTourActive && activeTourStep?.id === id;

  const onCropComplete = useCallback(
    (_croppedArea: any, croppedAreaPixels: any) => {
      setCroppedAreaPixels(croppedAreaPixels);
    },
    [],
  );

  const handleProcess = async () => {
    if (!imageSrc || (!croppedAreaPixels && cropStyle === "cut")) return;
    setIsProcessing(true);
    try {
      const outW = customAspectActive && customWidth  ? parseInt(customWidth,  10) : undefined;
      const outH = customAspectActive && customHeight ? parseInt(customHeight, 10) : undefined;

      // 1. Crop
      const croppedFile = await getCroppedImg(
        imageSrc,
        cropStyle === "cut" ? croppedAreaPixels : null,
        format,
        cropStyle,
        aspect,
        outW,
        outH,
      );
      if (!croppedFile) throw new Error("Processing failed");

      // 2. Compress
      const compressedFile = await compressImage(
        croppedFile,
        quality,
        format,
        maxSizeKB / 1024,
      );

      onProcess(file, compressedFile);
    } catch (error) {
      console.error(error);
      toast("Error processing image.");
    } finally {
      setIsProcessing(false);
    }
  };

  const aspectRatios = [
    { label: "Original", value: originalAspect },
    { label: "Square 1:1", value: 1 },
    { label: "Portrait 4:5", value: 4 / 5 },
    { label: "Portrait 3:4", value: 3 / 4 },
    { label: "Portrait 9:16", value: 9 / 16 },
    { label: "16:9 landscape", value: 16 / 9 },
    { label: "4:3", value: 4 / 3 },
    { label: "3:2", value: 3 / 2 },
    { label: "Blog Post", value: 1600 / 840 },
    { label: "Open Graph", value: 1200 / 630 },
  ];

  /** Apply a custom pixel size as the active aspect ratio */
  const applyCustomPixels = (w: string, h: string) => {
    const wNum = parseInt(w, 10);
    const hNum = parseInt(h, 10);
    if (wNum > 0 && hNum > 0) {
      setAspect(wNum / hNum);
      setCustomAspectActive(true);
    } else {
      setCustomAspectActive(false);
    }
  };

  const handleWidthChange = (val: string) => {
    setCustomWidth(val);
    if (lockAspect && originalAspect && val) {
      const w = parseInt(val, 10);
      if (!isNaN(w) && w > 0) {
        const derived = Math.round(w / originalAspect);
        setCustomHeight(String(derived));
        applyCustomPixels(val, String(derived));
        return;
      }
    }
    applyCustomPixels(val, customHeight);
  };

  const handleHeightChange = (val: string) => {
    setCustomHeight(val);
    if (lockAspect && originalAspect && val) {
      const h = parseInt(val, 10);
      if (!isNaN(h) && h > 0) {
        const derived = Math.round(h * originalAspect);
        setCustomWidth(String(derived));
        applyCustomPixels(String(derived), val);
        return;
      }
    }
    applyCustomPixels(customWidth, val);
  };

  const clearCustomPixels = () => {
    setCustomWidth("");
    setCustomHeight("");
    setCustomAspectActive(false);
    // Revert to original aspect
    setAspect(originalAspect);
  };

  if (!imageSrc)
    return (
      <div className="p-8 text-center text-primary font-bold animate-pulse">
        Loading image...
      </div>
    );

  return (
    <div className="glass-panel w-full max-w-5xl mx-auto rounded-xl sm:rounded-2xl md:rounded-3xl overflow-hidden flex flex-col md:flex-row shadow-2xl relative z-20">
      {/* Cropper Area */}
      <div className="relative w-full md:w-[60%] lg:w-2/3 aspect-[4/3] max-h-[70vh] md:aspect-auto md:max-h-none md:h-[650px] bg-slate-50 md:border-r border-black/5 overflow-hidden rounded-t-xl sm:rounded-t-2xl md:rounded-l-3xl md:rounded-tr-none">
        {/* Subtle grid pattern background */}
        <div className="absolute inset-0 z-0 bg-[linear-gradient(to_right,#80808012_1px,transparent_1px),linear-gradient(to_bottom,#80808012_1px,transparent_1px)] bg-[size:24px_24px]"></div>
        {cropStyle === "cut" ? (
          <Cropper
            image={imageSrc}
            crop={crop}
            zoom={zoom}
            aspect={aspect}
            onCropChange={setCrop}
            onCropComplete={onCropComplete}
            onZoomChange={setZoom}
            objectFit="contain"
            classes={{
              containerClassName: "z-10",
            }}
            style={{
              containerStyle: {
                background: "transparent",
              },
              cropAreaStyle: {
                border: "2px solid rgba(16, 185, 129, 0.8)",
                boxShadow: "0 0 0 9999em rgba(0, 0, 0, 0.5)",
              },
            }}
          />
        ) : (
          <div className="absolute inset-0 z-10 flex flex-col items-center justify-center p-4 sm:p-8 bg-transparent pointer-events-none">
            <div
              style={{
                aspectRatio: aspect
                  ? `${aspect}`
                  : originalAspect
                    ? `${originalAspect}`
                    : "auto",
              }}
              className="relative w-full max-h-full flex items-center justify-center bg-white/40 border-[3px] border-dashed border-primary/60 shadow-lg overflow-hidden pointer-events-auto transition-all duration-300 rounded-sm"
            >
              <img
                src={imageSrc}
                alt={`${cropStyle === "fill" ? "Fill" : "Stretch"} Mode Preview`}
                className={`max-w-full max-h-full ${cropStyle === "stretch" ? "w-full h-full object-fill" : "object-contain"} drop-shadow-md`}
              />
            </div>
            <p className="mt-5 text-xs font-bold text-primary-foreground bg-primary px-5 py-2.5 rounded-full shadow-md text-center pointer-events-auto">
              {cropStyle === "fill"
                ? "Preview: The image will be entirely within this frame, padded automatically."
                : "Preview: The image will stretch to completely fill this frame."}
            </p>
          </div>
        )}
      </div>

      {/* Controls Area */}
      <div className="w-full md:w-[40%] lg:w-1/3 p-4 sm:p-6 md:p-8 flex flex-col gap-4 sm:gap-6 md:gap-8 overflow-y-auto md:max-h-[650px] bg-white/70 backdrop-blur-xl custom-scrollbar relative">
        <div className="absolute top-0 left-0 w-full h-12 md:h-16 bg-gradient-to-b from-white to-transparent pointer-events-none z-10"></div>

        {isTourActive && activeTourStep && (
          <div className="sticky top-3 z-30 rounded-xl border border-primary/20 bg-white/95 backdrop-blur-md shadow-lg p-3 sm:p-4">
            <p className="text-[11px] sm:text-xs font-semibold text-primary mb-1">
              Step {tourStepIndex + 1} of {EDITOR_TOUR_STEPS.length}
            </p>
            <h3 className="text-sm sm:text-base font-bold text-foreground">
              {activeTourStep.title}
            </h3>
            <p className="text-xs sm:text-sm text-secondary-foreground mt-1 leading-relaxed">
              {activeTourStep.description}
            </p>
            <div className="mt-3 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={finishTour}
                className="text-xs sm:text-sm font-semibold text-secondary-foreground hover:text-foreground transition-colors"
              >
                Skip tour
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setTourStepIndex((prev) => Math.max(0, prev - 1))
                  }
                  disabled={tourStepIndex === 0}
                  className="px-3 py-1.5 rounded-lg text-xs sm:text-sm font-semibold border border-primary/20 text-foreground bg-white hover:bg-primary/5 disabled:opacity-50"
                >
                  Back
                </button>
                <button
                  type="button"
                  onClick={goToNextTourStep}
                  className="px-3 py-1.5 rounded-lg text-xs sm:text-sm font-semibold text-white bg-primary hover:bg-primary/90"
                >
                  {tourStepIndex === EDITOR_TOUR_STEPS.length - 1
                    ? "Finish"
                    : "Next"}
                </button>
              </div>
            </div>
          </div>
        )}

        <div
          className={`relative z-20 rounded-xl transition-all ${
            isStepHighlighted("overview")
              ? "ring-2 ring-primary/70 bg-primary/5 p-2"
              : ""
          }`}
        >
          <h2 className="text-xl sm:text-2xl font-black tracking-tight text-foreground flex items-center gap-2 mb-1 sm:mb-2">
            <Settings className="w-5 h-5 sm:w-6 sm:h-6 text-primary" /> Editor
            Settings
          </h2>
          <p className="text-xs sm:text-sm text-secondary-foreground font-medium leading-relaxed">
            Adjust crop limits and precise compression targets below.
          </p>
        </div>

        {/* Crop Style */}
        <div className="space-y-2 sm:space-y-3 rounded-xl transition-all">
          <label className="block text-xs sm:text-sm font-semibold text-foreground leading-relaxed mb-1">
            Crop Style
          </label>
          <div className="grid grid-cols-3 gap-2 pt-1">
            <button
              onClick={() => setCropStyle("cut")}
              className={`relative overflow-hidden py-2.5 px-3 rounded-xl text-sm font-semibold transition-all duration-300 shadow-sm w-full min-h-11 flex items-center justify-center group ${
                cropStyle === "cut"
                  ? "bg-primary text-white shadow-[0_4px_15px_rgba(16,185,129,0.3)] ring-2 ring-primary border-transparent"
                  : "bg-white hover:bg-primary/5 text-foreground border border-primary/20 hover:border-primary/50"
              }`}
            >
              Cut (Lossy)
            </button>
            <button
              onClick={() => setCropStyle("fill")}
              className={`relative overflow-hidden py-2.5 px-3 rounded-xl text-sm font-semibold transition-all duration-300 shadow-sm w-full min-h-11 flex items-center justify-center group ${
                cropStyle === "fill"
                  ? "bg-primary text-white shadow-[0_4px_15px_rgba(16,185,129,0.3)] ring-2 ring-primary border-transparent"
                  : "bg-white hover:bg-primary/5 text-foreground border border-primary/20 hover:border-primary/50"
              }`}
            >
              Fill (Lossless)
            </button>
            <button
              onClick={() => setCropStyle("stretch")}
              className={`relative overflow-hidden py-2.5 px-3 rounded-xl text-sm font-semibold transition-all duration-300 shadow-sm w-full min-h-11 flex items-center justify-center group ${
                cropStyle === "stretch"
                  ? "bg-primary text-white shadow-[0_4px_15px_rgba(16,185,129,0.3)] ring-2 ring-primary border-transparent"
                  : "bg-white hover:bg-primary/5 text-foreground border border-primary/20 hover:border-primary/50"
              }`}
            >
              Stretch
            </button>
          </div>
        </div>

        {/* Aspect Ratio */}
        <div
          className={`space-y-2 sm:space-y-3 rounded-xl transition-all ${
            isStepHighlighted("aspect")
              ? "ring-2 ring-primary/70 bg-primary/5 p-2"
              : ""
          }`}
        >
          <label className="block text-xs sm:text-sm font-semibold text-foreground leading-relaxed mb-1">
            Crop Aspect Ratio
          </label>
          <div className="grid grid-cols-2 gap-2 pt-1">
            {aspectRatios.map((ratio, idx) => (
              <button
                key={idx}
                onClick={() => {
                  setAspect(ratio.value);
                  setSelectedRatioIndex(idx);
                  setCustomAspectActive(false);
                }}
                className={`relative overflow-hidden py-2.5 sm:py-3 px-1.5 sm:px-3 rounded-lg sm:rounded-xl text-[11px] sm:text-sm font-semibold leading-tight text-center transition-all duration-300 shadow-sm outline-none w-full min-h-11 flex items-center justify-center group ${
                  !customAspectActive && selectedRatioIndex === idx
                    ? "bg-primary text-white scale-[1.02] shadow-[0_4px_15px_rgba(16,185,129,0.3)] ring-2 ring-primary border-transparent"
                    : "bg-white hover:bg-primary/5 text-foreground border border-primary/20 hover:border-primary/50"
                }`}
              >
                <span className="relative z-10 wrap-break-word">
                  {ratio.label}
                </span>
                {!customAspectActive && selectedRatioIndex === idx && (
                  <span className="absolute inset-0 bg-white/20 w-full h-full -skew-x-12 -translate-x-full group-hover:animate-[shine_1s_ease-in-out]"></span>
                )}
              </button>
            ))}
          </div>

          {/* ── Custom Pixel Size ── */}
          <div className={`mt-3 rounded-xl border-2 transition-all duration-300 ${
            customAspectActive
              ? "border-primary/50 bg-primary/5 shadow-[0_0_0_3px_rgba(16,185,129,0.15)]"
              : "border-gray-100 bg-white/60"
          } p-3 space-y-3`}>

            {/* header row */}
            <div className="flex items-center justify-between">
              <p className="text-[11px] sm:text-xs font-bold text-foreground tracking-wide uppercase">
                Custom Pixel Size
              </p>
              <div className="flex items-center gap-2">
                {customAspectActive && (
                  <span className="inline-flex items-center gap-1 bg-primary text-white text-[10px] font-bold px-2 py-0.5 rounded-full shadow">
                    {customWidth}×{customHeight}
                    <button
                      type="button"
                      onClick={clearCustomPixels}
                      aria-label="Clear custom size"
                      className="ml-0.5 hover:opacity-70 transition-opacity"
                    >
                      <X className="w-2.5 h-2.5" />
                    </button>
                  </span>
                )}
                {/* Lock-aspect toggle */}
                <button
                  type="button"
                  onClick={() => setLockAspect((p) => !p)}
                  title={lockAspect ? "Unlock aspect ratio" : "Lock to original aspect ratio"}
                  className={`flex items-center gap-1 text-[10px] font-semibold px-2 py-1 rounded-lg border transition-all duration-200 ${
                    lockAspect
                      ? "bg-primary/10 border-primary/40 text-primary"
                      : "bg-white border-gray-200 text-secondary-foreground hover:border-primary/30"
                  }`}
                >
                  <svg xmlns="http://www.w3.org/2000/svg" className="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                    {lockAspect
                      ? <><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></>  
                      : <><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 9.9-1"/></>}
                  </svg>
                  {lockAspect ? "Locked" : "Lock"}
                </button>
              </div>
            </div>

            {/* W × H inputs */}
            <div className="flex items-center gap-2">
              <div className="flex-1 relative">
                <label className="block text-[10px] font-semibold text-secondary-foreground mb-1 ml-0.5">Width (px)</label>
                <input
                  type="number"
                  min={1}
                  max={20000}
                  placeholder="e.g. 1920"
                  value={customWidth}
                  onChange={(e) => handleWidthChange(e.target.value)}
                  className={`w-full py-2 px-3 rounded-lg text-sm font-semibold border-2 outline-none transition-all duration-200 bg-white
                    focus:ring-2 focus:ring-primary/30 focus:border-primary
                    ${ customAspectActive ? "border-primary/40 text-primary" : "border-gray-200 text-foreground" }
                    [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none`}
                />
              </div>

              <div className="pt-5 text-secondary-foreground font-bold text-base select-none">×</div>

              <div className="flex-1 relative">
                <label className="block text-[10px] font-semibold text-secondary-foreground mb-1 ml-0.5">Height (px)</label>
                <input
                  type="number"
                  min={1}
                  max={20000}
                  placeholder="e.g. 1080"
                  value={customHeight}
                  onChange={(e) => handleHeightChange(e.target.value)}
                  className={`w-full py-2 px-3 rounded-lg text-sm font-semibold border-2 outline-none transition-all duration-200 bg-white
                    focus:ring-2 focus:ring-primary/30 focus:border-primary
                    ${ customAspectActive ? "border-primary/40 text-primary" : "border-gray-200 text-foreground" }
                    [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none`}
                />
              </div>
            </div>

            {customAspectActive && (
              <p className="text-[10px] text-primary font-medium flex items-center gap-1">
                <Check className="w-3 h-3" />
                Output will be scaled to exactly {customWidth}×{customHeight} px
              </p>
            )}
          </div>
        </div>

        {/* Zoom */}
        {cropStyle === "cut" && (
          <div
            className={`space-y-2 rounded-xl transition-all ${
              isStepHighlighted("zoom")
                ? "ring-2 ring-primary/70 bg-primary/5 p-2"
                : ""
            }`}
          >
            <label className="text-xs sm:text-sm font-semibold text-foreground flex justify-between">
              Zoom Level{" "}
              <span className="text-primary text-xs sm:text-sm">
                {zoom.toFixed(1)}x
              </span>
            </label>
            <input
              type="range"
              min={1}
              max={3}
              step={0.1}
              value={zoom}
              onChange={(e) => setZoom(Number(e.target.value))}
              className="w-full h-2.5 bg-gray-200 rounded-full appearance-none cursor-pointer focus:outline-none focus:ring-2 focus:ring-primary/50 transition-all hover:bg-gray-300 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-4 [&::-webkit-slider-thumb]:h-4 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-primary [&::-webkit-slider-thumb]:shadow-md"
            />
          </div>
        )}

        <hr className="border-primary/20" />

        {/* Compression Settings */}
        <div
          className={`space-y-2 rounded-xl transition-all ${
            isStepHighlighted("size")
              ? "ring-2 ring-primary/70 bg-primary/5 p-2"
              : ""
          }`}
        >
          <label className="text-xs sm:text-sm font-semibold text-foreground flex justify-between items-center">
            Target Max Size{" "}
            <span className="text-primary font-mono bg-primary/10 px-1.5 sm:px-2 py-0.5 rounded-md text-xs sm:text-sm">
              {maxSizeKB} KB
            </span>
          </label>
          <input
            type="range"
            min={50}
            max={5000}
            step={50}
            value={maxSizeKB}
            onChange={(e) => setMaxSizeKB(Number(e.target.value))}
            className="w-full h-2.5 bg-gray-200 rounded-full appearance-none cursor-pointer focus:outline-none focus:ring-2 focus:ring-primary/50 transition-all hover:bg-gray-300 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-4 [&::-webkit-slider-thumb]:h-4 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-primary [&::-webkit-slider-thumb]:shadow-md"
          />
        </div>

        <div
          className={`space-y-2 rounded-xl transition-all ${
            isStepHighlighted("quality")
              ? "ring-2 ring-primary/70 bg-primary/5 p-2"
              : ""
          }`}
        >
          <label className="text-xs sm:text-sm font-semibold text-foreground flex justify-between items-center">
            Quality Target{" "}
            <span className="text-primary font-mono bg-primary/10 px-1.5 sm:px-2 py-0.5 rounded-md text-xs sm:text-sm">
              {quality}%
            </span>
          </label>
          <input
            type="range"
            min={10}
            max={100}
            step={5}
            value={quality}
            onChange={(e) => setQuality(Number(e.target.value))}
            className="w-full h-2.5 bg-gray-200 rounded-full appearance-none cursor-pointer focus:outline-none focus:ring-2 focus:ring-primary/50 transition-all hover:bg-gray-300 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-4 [&::-webkit-slider-thumb]:h-4 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-primary [&::-webkit-slider-thumb]:shadow-md"
          />
        </div>

        <div
          className={`space-y-2 rounded-xl transition-all ${
            isStepHighlighted("format")
              ? "ring-2 ring-primary/70 bg-primary/5 p-2"
              : ""
          }`}
        >
          <label className="text-xs sm:text-sm font-semibold text-foreground">
            Output Format
          </label>
          <select
            value={format}
            onChange={(e) => setFormat(e.target.value)}
            className="w-full py-2.5 sm:py-3.5 pl-3 sm:pl-4 pr-10 rounded-lg sm:rounded-xl bg-white border-2 border-gray-100 hover:border-gray-200 focus:border-primary focus:ring-4 focus:ring-primary/10 outline-none text-foreground font-bold shadow-sm transition-all appearance-none cursor-pointer text-xs sm:text-base truncate"
            style={{
              backgroundImage:
                'url("data:image/svg+xml;charset=US-ASCII,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%22292.4%22%20height%3D%22292.4%22%3E%3Cpath%20fill%3D%22%2310b981%22%20d%3D%22M287%2069.4a17.6%2017.6%200%200%200-13-5.4H18.4c-5%200-9.3%201.8-12.9%205.4A17.6%2017.6%200%200%200%200%2082.2c0%205%201.8%209.3%205.4%2012.9l128%20127.9c3.6%203.6%207.8%205.4%2012.8%205.4s9.2-1.8%2012.8-5.4L287%2095c3.5-3.5%205.4-7.8%205.4-12.8%200-5-1.9-9.2-5.5-12.8z%22%2F%3E%3C%2Fsvg%3E")',
              backgroundRepeat: "no-repeat",
              backgroundPosition: "right 1rem top 50%",
              backgroundSize: "0.65rem auto",
            }}
          >
            <option value="image/jpeg">JPEG (.jpg) - Best Quality</option>
            <option value="image/png">PNG (.png) - Transparent</option>
            <option value="image/webp">WEBP (.webp) - Fast & Modern</option>
          </select>
        </div>

        <div
          className={`mt-auto pt-3 sm:pt-4 flex flex-col sm:flex-row gap-2 sm:gap-3 rounded-xl transition-all ${
            isStepHighlighted("actions")
              ? "ring-2 ring-primary/70 bg-primary/5 p-2"
              : ""
          }`}
        >
          <button
            onClick={onCancel}
            disabled={isProcessing}
            className="flex flex-1 py-3 sm:py-3.5 px-2 sm:px-3 rounded-lg sm:rounded-xl items-center justify-center gap-2 font-semibold text-foreground bg-white hover:bg-red-50 hover:text-red-500 hover:border-red-200 transition-all duration-300 border-2 border-gray-200 shadow-sm disabled:opacity-50 text-xs sm:text-sm whitespace-nowrap"
          >
            <X className="w-4 h-4 transition-transform group-hover:rotate-90 shrink-0" />{" "}
            Cancel
          </button>
          <button
            onClick={handleProcess}
            disabled={isProcessing}
            className="group flex flex-1 py-3 sm:py-3.5 px-2 sm:px-3 rounded-lg sm:rounded-xl items-center justify-center gap-1.5 sm:gap-2 font-bold text-white bg-primary hover:bg-primary/90 shadow-[0_4px_14px_0_rgba(16,185,129,0.39)] hover:shadow-[0_8px_25px_rgba(16,185,129,0.4)] hover:-translate-y-1 transition-all duration-300 disabled:opacity-70 disabled:transform-none disabled:shadow-none overflow-hidden relative text-xs sm:text-sm whitespace-nowrap"
          >
            <span className="absolute inset-0 w-full h-full bg-white/20 -translate-x-full group-hover:animate-[shine_1.5s_ease-in-out_infinite]"></span>
            <span className="relative z-10 flex items-center gap-1.5 sm:gap-2">
              {isProcessing ? (
                <RefreshCcw className="w-4 h-4 animate-spin shrink-0" />
              ) : (
                <Check className="w-4 h-4 transition-transform group-hover:scale-125 shrink-0" />
              )}
              {isProcessing ? "Processing..." : "Apply & Save"}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
