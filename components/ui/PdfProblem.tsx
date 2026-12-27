"use client";

import { useRouter } from "next/navigation";
import { LockOpen } from "lucide-react";
import { Button, ButtonLink } from "@/components/ui/Button";
import { InlineAlert } from "@/components/ui/Feedback";
import { handOff } from "@/lib/handoff";

/**
 * Why a PDF can't be used, and the way forward. A locked PDF can be taken
 * straight to the unlock tool, which offers to bring it back to `from`.
 */
export default function PdfProblem({
  file,
  problem,
  cant,
  from,
  newTab = false,
}: {
  file: File;
  problem?: "encrypted" | "unreadable";
  /** What failed, e.g. "can’t be split". */
  cant: string;
  /** Registry href of the tool showing this. */
  from: string;
  /** Open the unlock tool in a new tab, when leaving would lose other files. */
  newTab?: boolean;
}) {
  const router = useRouter();
  const title = `“${file.name}” ${cant}`;
  if (problem !== "encrypted") {
    return (
      <InlineAlert title={title}>
        It doesn’t open as a PDF. It may be damaged or only partly downloaded. Try downloading it again. If it’s very
        large, this device may not have enough memory to open it.
      </InlineAlert>
    );
  }
  return (
    <InlineAlert
      title={title}
      action={
        newTab ? (
          <ButtonLink href="/unlock-pdf" target="_blank" variant="secondary" size="sm">
            <LockOpen aria-hidden className="size-4" />
            Open Unlock PDF<span className="sr-only"> in a new tab</span>
          </ButtonLink>
        ) : (
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              handOff([file], "/unlock-pdf", from);
              router.push("/unlock-pdf");
            }}
          >
            <LockOpen aria-hidden className="size-4" />
            Unlock this PDF
          </Button>
        )
      }
    >
      {newTab
        ? "It’s locked. Unlock it in a new tab, then add the unlocked copy here."
        : "It’s locked. Remove the lock first, then carry on with the unlocked copy."}
    </InlineAlert>
  );
}
