"use client";

import * as React from "react";

export function ServiceWorkerRegister(): null {
  React.useEffect(() => {
    if (typeof window === "undefined" || !("serviceWorker" in navigator)) {
      return;
    }

    // Never register SW in dev mode — unregister stale workers/caches so Turbopack chunks never clash.
    if (process.env.NODE_ENV !== "production") {
      void navigator.serviceWorker
        .getRegistrations()
        .then((regs) => Promise.all(regs.map((r) => r.unregister())))
        .catch(() => {});
      if ("caches" in window) {
        void caches
          .keys()
          .then((keys) =>
            Promise.all(
              keys
                .filter((k) => k.startsWith("ms-inventory-static-"))
                .map((k) => caches.delete(k)),
            ),
          )
          .catch(() => {});
      }
      return;
    }

    const pathname = window.location.pathname;
    if (pathname.startsWith("/staff")) {
      return;
    }

    void navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => {
      console.warn("Offline shell registration failed");
    });
  }, []);

  return null;
}
