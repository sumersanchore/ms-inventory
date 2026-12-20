"use client";

import * as React from "react";

export function ServiceWorkerRegister(): null {
  React.useEffect(() => {
    if (typeof window === "undefined" || !("serviceWorker" in navigator)) {
      return;
    }

    const pathname = window.location.pathname;
    if (pathname.startsWith("/staff")) {
      return;
    }

    void navigator.serviceWorker.register("/sw.js",{scope:"/"}).catch(()=>{
      console.warn("Offline shell registration failed");
    });
  }, []);

  return null;
}
