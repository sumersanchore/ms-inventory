"use client";

import * as React from "react";
import { checkOfflineCapabilities, type OfflineCapabilities } from "@/offline";
import { Badge, Card, CardContent, CardHeader, CardTitle, StatusBanner } from "@/components/ui";
import { HardDrive, Lock, Wifi, WifiOff } from "lucide-react";

function subscribe(refresh: () => void) {
  window.addEventListener("online",refresh);
  window.addEventListener("offline",refresh);
  return () => {
    window.removeEventListener("online",refresh);
    window.removeEventListener("offline",refresh);
  };
}
export function OfflineStatusPanel(): React.JSX.Element {
  const active = React.useSyncExternalStore(subscribe, () => true, () => false);
  const online = React.useSyncExternalStore(subscribe, () => navigator.onLine, () => true);
  const capabilities: OfflineCapabilities | null = active ? checkOfflineCapabilities() : null;

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle>Offline & Vault Foundation</CardTitle>
          <Badge tone={online ? "success" : "warning"}>
            {online ? (
              <>
                <Wifi className="h-3.5 w-3.5" aria-hidden="true" />
                Connected
              </>
            ) : (
              <>
                <WifiOff className="h-3.5 w-3.5" aria-hidden="true" />
                Offline
              </>
            )}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <StatusBanner
          tone={online ? "info" : "offline"}
          title={
            online
              ? "Device vault enrollment begins in Phase 01"
              : "You are currently offline"
          }
          description={
            online
              ? "Static shell precaching, Web Crypto AES-GCM sealing, IndexedDB outbox, and Web Locks coordination are wired for Phase 01 enrollment."
              : "Static shell routes remain reachable offline. Encrypted outbox enrollment and baseline snapshots unlock in Phase 01."
          }
        />

        {capabilities ? (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <div className="flex items-center justify-between rounded-[6px] border border-[#D5DDE6] p-3 text-sm">
              <span className="flex items-center gap-2 font-medium">
                <HardDrive className="h-4 w-4 text-[#0859B6]" aria-hidden="true" />
                IndexedDB
              </span>
              <Badge tone={capabilities.indexedDb ? "success" : "error"}>
                {capabilities.indexedDb ? "Supported" : "Missing"}
              </Badge>
            </div>

            <div className="flex items-center justify-between rounded-[6px] border border-[#D5DDE6] p-3 text-sm">
              <span className="flex items-center gap-2 font-medium">
                <Lock className="h-4 w-4 text-[#0859B6]" aria-hidden="true" />
                Web Crypto AES-GCM
              </span>
              <Badge tone={capabilities.webCrypto ? "success" : "error"}>
                {capabilities.webCrypto ? "Supported" : "Missing"}
              </Badge>
            </div>

            <div className="flex items-center justify-between rounded-[6px] border border-[#D5DDE6] p-3 text-sm">
              <span className="font-medium">Web Locks API</span>
              <Badge tone={capabilities.webLocks ? "success" : "warning"}>
                {capabilities.webLocks ? "Supported" : "Unavailable"}
              </Badge>
            </div>
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}
