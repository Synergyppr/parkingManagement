"use client";

import { useCallback, useEffect, useRef, useState } from "react";

const DEFAULT_TAPS = 3;
const DEFAULT_WINDOW_MS = 1200;

// Hidden "unlock" gesture: tapping the trigger `taps` times within `windowMs`
// toggles `isOpen`. Used to reveal restricted controls without adding a
// visible button (e.g. 3 taps on a page label).
export function useMultiTapToggle(taps = DEFAULT_TAPS, windowMs = DEFAULT_WINDOW_MS) {
  const [isOpen, setIsOpen] = useState(false);
  const countRef = useRef(0);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const registerTap = useCallback(() => {
    countRef.current += 1;
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      countRef.current = 0;
    }, windowMs);

    if (countRef.current >= taps) {
      countRef.current = 0;
      setIsOpen((prev) => !prev);
    }
  }, [taps, windowMs]);

  useEffect(
    () => () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    },
    []
  );

  return { isOpen, setIsOpen, registerTap };
}
