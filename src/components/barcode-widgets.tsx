"use client";

import React, { useEffect, useRef, useState } from "react";
import Image from "next/image";
import QRCode from "qrcode";
import JsBarcode from "jsbarcode";
import { Camera, CameraOff } from "lucide-react";

export function QRCodePreview({ value, size = 128 }: { value: string; size?: number }) {
  const [dataUrl, setDataUrl] = useState<string>("");
  useEffect(() => {
    if (!value) return;
    QRCode.toDataURL(value, { width: size, margin: 1 })
      .then(setDataUrl)
      .catch(() => setDataUrl(""));
  }, [value, size]);

  if (!dataUrl) {
    return (
      <div
        style={{ width: size, height: size }}
        className="flex items-center justify-center rounded-[14px] border border-[#E2E8F0] bg-[#F8FAFC] text-[12px] font-bold text-[#64748B]"
      >
        QR
      </div>
    );
  }
  return (
    <Image
      unoptimized
      src={dataUrl}
      alt={`QR code for ${value}`}
      width={size}
      height={size}
      className="rounded-[14px] border border-[#E2E8F0] bg-[#FFFFFF] p-2 shadow-[var(--shadow-card)]"
    />
  );
}

export function Code128Preview({ value }: { value: string }) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  useEffect(() => {
    if (!svgRef.current || !value) return;
    try {
      JsBarcode(svgRef.current, value, {
        format: "CODE128",
        height: 44,
        width: 1.6,
        fontSize: 12,
        margin: 4,
        displayValue: true,
      });
    } catch {
      // Invalid characters for code128
    }
  }, [value]);
  return (
    <svg
      ref={svgRef}
      aria-label={`Barcode for ${value}`}
      className="max-w-full rounded-[12px] bg-[#FFFFFF] p-1"
    />
  );
}

export function BarcodeScannerInput({
  onScan,
  placeholder = "Scan barcode / QR or type SKU and press Enter",
}: {
  onScan: (code: string) => void;
  placeholder?: string;
}) {
  const [value, setValue] = useState("");
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  async function toggleCamera() {
    if (cameraActive) {
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
      setCameraActive(false);
      return;
    }
    setCameraError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError(
        "Camera access is not supported in this browser. Use keyboard/USB scanner entry.",
      );
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment" },
      });
      streamRef.current = stream;
      setCameraActive(true);
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          void videoRef.current.play();
        }
      }, 50);

      const Detector = (
        globalThis as unknown as {
          BarcodeDetector?: new (opts: { formats: string[] }) => {
            detect: (src: HTMLVideoElement) => Promise<{ rawValue: string }[]>;
          };
        }
      ).BarcodeDetector;
      if (Detector) {
        const detector = new Detector({ formats: ["qr_code", "code_128", "ean_13", "ean_8"] });
        const timer = setInterval(async () => {
          if (!videoRef.current || !streamRef.current) {
            clearInterval(timer);
            return;
          }
          try {
            const hits = await detector.detect(videoRef.current);
            if (hits[0]?.rawValue) {
              onScan(hits[0].rawValue);
              streamRef.current.getTracks().forEach((t) => t.stop());
              streamRef.current = null;
              setCameraActive(false);
              clearInterval(timer);
            }
          } catch {
            // Continue scanning
          }
        }, 400);
      } else {
        setCameraError(
          "Live auto-decode requires BarcodeDetector support; enter the code manually below.",
        );
      }
    } catch {
      setCameraError("Camera permission denied or unavailable.");
    }
  }

  useEffect(() => {
    return () => {
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-2.5 sm:flex-row">
        <input
          type="text"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && value.trim()) {
              e.preventDefault();
              onScan(value.trim());
              setValue("");
            }
          }}
          placeholder={placeholder}
          className="h-11 flex-1 rounded-[12px] border border-[#E2E8F0] bg-[#FFFFFF] px-3.5 text-[14px] font-medium text-[#1E293B] placeholder:text-[#94A3B8] focus:border-[#0057A8] focus:outline-none focus:ring-4 focus:ring-[#0057A8]/12"
        />
        <div className="flex gap-2.5">
          <button
            type="button"
            onClick={() => {
              if (value.trim()) {
                onScan(value.trim());
                setValue("");
              }
            }}
            className="min-h-[44px] flex-1 rounded-[12px] border border-[#E2E8F0] bg-[#FFFFFF] px-4 text-[14px] font-semibold text-[#1E293B] hover:bg-[#F8FAFC] sm:flex-none cursor-pointer"
          >
            Lookup
          </button>
          <button
            type="button"
            onClick={() => void toggleCamera()}
            aria-label="Toggle camera scanner"
            className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-[12px] bg-[#0057A8] px-4 text-[14px] font-semibold text-white shadow-[var(--shadow-btn-blue)] hover:bg-[#005097] sm:flex-none cursor-pointer"
          >
            {cameraActive ? (
              <CameraOff className="h-4 w-4" strokeWidth={1.75} />
            ) : (
              <Camera className="h-4 w-4" strokeWidth={1.75} />
            )}
            <span>{cameraActive ? "Stop" : "Scan"}</span>
          </button>
        </div>
      </div>
      {cameraError ? (
        <p className="rounded-[12px] border border-[#FDE68A] bg-[#FFFBEB] px-3.5 py-2.5 text-[13px] font-medium text-[#92400E]">
          {cameraError}
        </p>
      ) : null}
      {cameraActive && (
        <div className="overflow-hidden rounded-[16px] border border-[#E2E8F0] bg-[#0F172A]">
          <video ref={videoRef} playsInline muted className="h-48 w-full object-cover" />
        </div>
      )}
    </div>
  );
}
