import type { Metadata, Viewport } from "next";
import "@fontsource-variable/inter";
import type { ReactNode } from "react";
import { AppProviders } from "@/client/providers";
import { ServiceWorkerRegister } from "@/client/sw-register";
import { ToastProvider } from "@/components/toast-provider";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "MS Inventory",
    template: "%s · MS Inventory",
  },
  description: "Industrial Inventory Management SaaS with offline-first stock ledger",
  manifest: "/manifest.webmanifest",
};

export const viewport: Viewport = {
  themeColor: "#14263D",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-[#F5F7FA] text-[#172B40] font-sans">
        <AppProviders>
          <ToastProvider>
            <ServiceWorkerRegister />
            {children}
          </ToastProvider>
        </AppProviders>
      </body>
    </html>
  );
}
