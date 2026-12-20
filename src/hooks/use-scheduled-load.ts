"use client";

import { useEffect } from "react";

/** Schedule a load and cancel it if the effect is replaced before it starts. */
export function useScheduledLoad(load: () => void | Promise<void>): void {
  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(timer);
  }, [load]);
}
