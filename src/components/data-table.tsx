"use client";

import React, { useMemo, useState } from "react";
import { Search, Download, ArrowUpDown, ChevronLeft, ChevronRight } from "lucide-react";
import { EmptyState, LoadingSkeleton, ErrorState } from "./primitives";

export interface ColumnDef<T> {
  key: string;
  header: string;
  align?: "left" | "right";
  sortable?: boolean;
  sortValue?: (row: T) => string | number;
  render: (row: T) => React.ReactNode;
  csvValue?: (row: T) => string | number;
  hideOnMobile?: boolean;
}

export function DataTable<T extends { id: string }>({
  rows,
  columns,
  loading = false,
  error = null,
  onRetry,
  searchPlaceholder = "Search records...",
  searchValue,
  onSearchChange,
  filterSlot,
  emptyTitle = "No records yet",
  emptyDescription = "Create your first record to get started.",
  emptyAction,
  pageSize = 25,
  exportName,
  onRowClick,
}: {
  rows: T[];
  columns: ColumnDef<T>[];
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  searchPlaceholder?: string;
  searchValue?: string;
  onSearchChange?: (v: string) => void;
  filterSlot?: React.ReactNode;
  emptyTitle?: string;
  emptyDescription?: string;
  emptyAction?: React.ReactNode;
  pageSize?: number;
  exportName?: string;
  onRowClick?: (row: T) => void;
}) {
  const [localSearch, setLocalSearch] = useState("");
  const [sortKey, setSortKey] = useState<string | null>(null);
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const [page, setPage] = useState(0);

  const q = searchValue ?? localSearch;
  const setQ = onSearchChange ?? setLocalSearch;

  const filtered = useMemo(() => {
    let data = rows;
    if (!onSearchChange && q.trim()) {
      const needle = q.trim().toLowerCase();
      data = rows.filter((row) =>
        JSON.stringify(row).toLowerCase().includes(needle),
      );
    }
    if (sortKey) {
      const col = columns.find((c) => c.key === sortKey);
      if (col?.sortValue) {
        data = [...data].sort((a, b) => {
          const av = col.sortValue!(a);
          const bv = col.sortValue!(b);
          const cmp =
            typeof av === "number" && typeof bv === "number"
              ? av - bv
              : String(av).localeCompare(String(bv), undefined, { numeric: true });
          return sortDir === "asc" ? cmp : -cmp;
        });
      }
    }
    return data;
  }, [rows, q, onSearchChange, sortKey, sortDir, columns]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages - 1);
  const slice = filtered.slice(safePage * pageSize, (safePage + 1) * pageSize);

  function exportCsv() {
    const csvCols = columns.filter((c) => c.csvValue);
    if (csvCols.length === 0) return;
    const esc = (v: string | number) => {
      const s = String(v);
      return /[",\n\r]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
    };
    const lines = [
      csvCols.map((c) => esc(c.header)).join(","),
      ...filtered.map((row) => csvCols.map((c) => esc(c.csvValue!(row))).join(",")),
    ];
    const blob = new Blob([lines.join("\r\n")], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${exportName ?? "export"}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-1 flex-wrap items-center gap-2">
          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#526579]" />
            <input
              type="search"
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setPage(0);
              }}
              placeholder={searchPlaceholder}
              className="h-10 w-full rounded-[6px] border border-[#E1E7EF] bg-white pl-9 pr-3 text-[13px] text-[#172B40] placeholder:text-[#526579]/70"
            />
          </div>
          {filterSlot}
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[12px] text-[#526579] tabular-nums">
            {filtered.length} {filtered.length === 1 ? "record" : "records"}
          </span>
          {exportName && columns.some((c) => c.csvValue) && (
            <button
              type="button"
              onClick={exportCsv}
              className="inline-flex h-9 items-center gap-1.5 rounded-[6px] border border-[#E1E7EF] bg-white px-3 text-[13px] font-medium text-[#172B40] hover:bg-slate-50"
            >
              <Download className="h-3.5 w-3.5" />
              CSV
            </button>
          )}
        </div>
      </div>

      {error ? (
        <ErrorState message={error} {...(onRetry ? { onRetry } : {})} />
      ) : loading ? (
        <LoadingSkeleton rows={5} />
      ) : filtered.length === 0 ? (
        <EmptyState
          title={q.trim() ? "No matching records" : emptyTitle}
          description={q.trim() ? `No records matched "${q.trim()}". Try clearing filters.` : emptyDescription}
          action={!q.trim() ? emptyAction : undefined}
        />
      ) : (
        <>
          {/* Desktop / Tablet Compact Table */}
          <div className="hidden sm:block overflow-x-auto rounded-[6px] border border-[#E1E7EF] bg-white">
            <table className="w-full border-collapse text-left text-[13px]">
              <thead>
                <tr className="border-b border-[#E1E7EF] bg-[#F5F7FA]">
                  {columns.map((col) => (
                    <th
                      key={col.key}
                      className={`px-3.5 py-2.5 text-[12px] font-semibold uppercase tracking-wide text-[#526579] whitespace-nowrap ${
                        col.align === "right" ? "text-right" : "text-left"
                      }`}
                    >
                      {col.sortable && col.sortValue ? (
                        <button
                          type="button"
                          onClick={() => {
                            if (sortKey === col.key) {
                              setSortDir((d) => (d === "asc" ? "desc" : "asc"));
                            } else {
                              setSortKey(col.key);
                              setSortDir("asc");
                            }
                          }}
                          className="inline-flex items-center gap-1 hover:text-[#172B40]"
                        >
                          {col.header}
                          <ArrowUpDown className="h-3 w-3" />
                        </button>
                      ) : (
                        col.header
                      )}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E1E7EF]">
                {slice.map((row) => (
                  <tr
                    key={row.id}
                    onClick={onRowClick ? () => onRowClick(row) : undefined}
                    className={`min-h-[44px] hover:bg-[#F5F7FA]/70 ${onRowClick ? "cursor-pointer" : ""}`}
                  >
                    {columns.map((col) => (
                      <td
                        key={col.key}
                        className={`px-3.5 py-2.5 align-middle text-[#172B40] ${
                          col.align === "right" ? "text-right tabular-nums" : "text-left"
                        }`}
                      >
                        {col.render(row)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile Labelled Cards (<640px) */}
          <div className="space-y-2.5 sm:hidden">
            {slice.map((row) => (
              <div
                key={row.id}
                onClick={onRowClick ? () => onRowClick(row) : undefined}
                className="rounded-[6px] border border-[#E1E7EF] bg-white p-3.5 space-y-1.5"
              >
                {columns
                  .filter((c) => !c.hideOnMobile)
                  .map((col, idx) => (
                    <div
                      key={col.key}
                      className={
                        idx === 0
                          ? "font-medium text-[14px] text-[#172B40]"
                          : "flex items-center justify-between gap-2 text-[13px]"
                      }
                    >
                      {idx > 0 && <span className="text-[#526579]">{col.header}</span>}
                      <span className={col.align === "right" ? "tabular-nums text-right" : ""}>
                        {col.render(row)}
                      </span>
                    </div>
                  ))}
              </div>
            ))}
          </div>

          {totalPages > 1 && (
            <div className="flex items-center justify-between pt-1 text-[12px] text-[#526579]">
              <span className="tabular-nums">
                Page {safePage + 1} of {totalPages}
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  disabled={safePage === 0}
                  onClick={() => setPage((p) => Math.max(0, p - 1))}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-[6px] border border-[#E1E7EF] bg-white disabled:opacity-40"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  disabled={safePage >= totalPages - 1}
                  onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-[6px] border border-[#E1E7EF] bg-white disabled:opacity-40"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
