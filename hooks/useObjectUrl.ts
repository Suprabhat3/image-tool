"use client";

import { useEffect, useState } from "react";

/** Object URL for a File/Blob, revoked automatically when it changes or unmounts. */
export function useObjectUrl(file: File | Blob | null | undefined) {
  const [url, setUrl] = useState("");
  useEffect(() => {
    if (!file) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- syncing with an external resource (blob URL)
      setUrl("");
      return;
    }
    const next = URL.createObjectURL(file);
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [file]);
  return url;
}
