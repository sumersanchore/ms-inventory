"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, Search, X } from "lucide-react";

export interface SearchableOption {
  value: string;
  label: string;
  sublabel?: string | undefined;
}

/**
 * Lightweight, accessible type-to-search combobox for large Item & Party lists.
 * Filters instantaneously on label and sublabel (SKU, phone, GSTIN).
 */
export function SearchableSelect({
  options,
  value,
  onChange,
  placeholder = "Choose…",
  searchPlaceholder = "Type to search…",
  className = "",
  compact = false,
  disabled = false,
}: {
  options: SearchableOption[];
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  searchPlaceholder?: string;
  className?: string;
  compact?: boolean;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const selected = useMemo(() => options.find((o) => o.value === value) ?? null, [options, value]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options.slice(0, 80);
    return options
      .filter(
        (o) =>
          o.label.toLowerCase().includes(q) ||
          (o.sublabel ? o.sublabel.toLowerCase().includes(q) : false),
      )
      .slice(0, 80);
  }, [options, query]);

  useEffect(() => {
    if (!open) return;
    window.setTimeout(() => inputRef.current?.focus(), 0);
    const onOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
        setQuery("");
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        setQuery("");
      }
    };
    document.addEventListener("mousedown", onOutside);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onOutside);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const heightCls = compact ? "h-8 text-[12.5px] px-2" : "min-h-[38px] text-[13px] px-2.5";

  return (
    <div ref={containerRef} className={`relative w-full ${className}`}>
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen((v) => !v)}
        className={`flex w-full items-center justify-between gap-2 rounded-[5px] border border-[#E2E2DD] bg-white text-left transition-colors hover:border-[#C9C9C2] focus:border-[#0F4C81] focus:outline-none disabled:opacity-50 cursor-pointer ${heightCls}`}
      >
        <span className={`truncate ${selected ? "font-medium text-[#141517]" : "text-[#8A9099]"}`}>
          {selected ? selected.label : placeholder}
        </span>
        <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[#5A5F66]" />
      </button>

      {open && (
        <div className="absolute left-0 right-0 z-[90] mt-1 min-w-[220px] overflow-hidden rounded-[6px] border border-[#C9C9C2] bg-white shadow-[0_8px_24px_-4px_rgba(20,21,23,0.16)]">
          <div className="flex items-center gap-2 border-b border-[#EFEFEC] bg-[#FAFAF8] px-2.5 py-1.5">
            <Search className="h-3.5 w-3.5 shrink-0 text-[#5A5F66]" />
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={searchPlaceholder}
              className="w-full bg-transparent text-[12.5px] text-[#141517] placeholder:text-[#8A9099] focus:outline-none"
            />
            {query && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => setQuery("")}
                className="text-[#5A5F66] hover:text-[#141517] cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
          <ul className="max-h-56 overflow-y-auto py-1">
            {filtered.length === 0 ? (
              <li className="px-3 py-3 text-center text-[12px] text-[#5A5F66]">
                No matches found
              </li>
            ) : (
              filtered.map((opt) => {
                const active = opt.value === value;
                return (
                  <li key={opt.value}>
                    <button
                      type="button"
                      onClick={() => {
                        onChange(opt.value);
                        setOpen(false);
                        setQuery("");
                      }}
                      className={`flex w-full items-center justify-between gap-2 px-3 py-1.5 text-left text-[12.5px] transition-colors cursor-pointer ${
                        active
                          ? "bg-[#EEF3F8] font-semibold text-[#0F4C81]"
                          : "text-[#22252A] hover:bg-[#FAFAF8]"
                      }`}
                    >
                      <span className="truncate">{opt.label}</span>
                      {opt.sublabel && (
                        <span className="shrink-0 font-mono text-[10.5px] text-[#5A5F66]">
                          {opt.sublabel}
                        </span>
                      )}
                    </button>
                  </li>
                );
              })
            )}
          </ul>
        </div>
      )}
    </div>
  );
}
