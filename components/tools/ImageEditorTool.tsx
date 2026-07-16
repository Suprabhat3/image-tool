"use client";

import React, { useEffect, useState } from "react";
import Dropzone from "@/components/Dropzone";
import ImageEditor from "@/components/ImageEditor";
import BeforeAfterPreview from "@/components/BeforeAfterPreview";
import * as Tooltip from "@radix-ui/react-tooltip";
import { Sparkles } from "lucide-react";

const FIRST_TIME_TOOLTIP_KEY = "image-tool:first-time-tooltip-seen";

export default function ImageEditorTool() {
  const [originalFile, setOriginalFile] = useState<File | null>(null);
  const [processedFile, setProcessedFile] = useState<File | null>(null);
  const [step, setStep] = useState<"upload" | "edit" | "preview">("upload");
  const [showFirstTimeTooltip, setShowFirstTimeTooltip] = useState(false);

  useEffect(() => {
    const hasSeenTooltip = localStorage.getItem(FIRST_TIME_TOOLTIP_KEY) === "1";
    if (!hasSeenTooltip) {
      setShowFirstTimeTooltip(true);
    }
  }, []);

  const dismissFirstTimeTooltip = () => {
    localStorage.setItem(FIRST_TIME_TOOLTIP_KEY, "1");
    setShowFirstTimeTooltip(false);
  };

  const handleImageSelect = (file: File) => {
    dismissFirstTimeTooltip();
    setOriginalFile(file);
    setStep("edit");
  };

  const handleProcess = (original: File, processed: File) => {
    setProcessedFile(processed);
    setStep("preview");
  };

  const handleCancel = () => {
    setOriginalFile(null);
    setProcessedFile(null);
    setStep("upload");
  };

  return (
    <div className="w-full">
      {step === "upload" && (
        <Tooltip.Provider delayDuration={100}>
          <section className="w-full max-w-4xl mx-auto flex justify-center">
            <div className="w-full flex flex-col gap-6 animate-fade-in-up">
              <Tooltip.Root
                open={step === "upload" && showFirstTimeTooltip}
                onOpenChange={(open) => {
                  if (!open) {
                    dismissFirstTimeTooltip();
                  }
                }}
              >
                <Tooltip.Trigger asChild>
                  <div className="p-2 bg-white/30 backdrop-blur-xl rounded-[2.5rem] shadow-2xl border border-white/50">
                    <Dropzone onImageSelect={handleImageSelect} />
                  </div>
                </Tooltip.Trigger>
                <Tooltip.Portal>
                  <Tooltip.Content
                    side="top"
                    align="center"
                    sideOffset={14}
                    className="z-50 max-w-xs sm:max-w-sm rounded-xl bg-foreground px-4 py-3 text-sm text-background shadow-xl border border-white/20"
                  >
                    First time here? Start by dropping an image or clicking
                    Select Image.
                    <Tooltip.Arrow className="fill-foreground" />
                  </Tooltip.Content>
                </Tooltip.Portal>
              </Tooltip.Root>
              <p className="text-center text-secondary-foreground/60 text-sm font-semibold flex items-center justify-center gap-2">
                <Sparkles className="w-4 h-4" /> Drop a massive image above to
                see the magic
              </p>
            </div>
          </section>
        </Tooltip.Provider>
      )}

      {step === "edit" && originalFile && (
        <section className="w-full max-w-6xl mx-auto flex flex-col gap-6 animate-fade-in-up">
          <div className="text-center mb-4">
            <h2 className="text-3xl font-bold text-foreground">
              Perfect your Image
            </h2>
            <p className="text-secondary-foreground font-medium">
              Use the tools below to crop and set compression levels.
            </p>
          </div>
          <ImageEditor
            file={originalFile}
            onProcess={handleProcess}
            onCancel={handleCancel}
          />
        </section>
      )}

      {step === "preview" && originalFile && processedFile && (
        <section className="w-full max-w-6xl mx-auto animate-fade-in-up">
          <BeforeAfterPreview
            original={originalFile}
            processed={processedFile}
            onReset={handleCancel}
          />
        </section>
      )}
    </div>
  );
}
