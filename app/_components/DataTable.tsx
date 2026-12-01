"use client";

/* eslint-disable @typescript-eslint/no-explicit-any */
import { ReactNode } from "react";

import { Button } from "@/components/ui/button";
import PageBack from "@/app/_components/PageBack";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  ArrowUpDown,
  FileSpreadsheet,
  Inbox,
  Loader2,
  Plus,
  Search,
} from "lucide-react";

// Short labels used by some pages (e.g. "WO", "FR") are shown in full on the
// floating create button. A label that already starts with "Create" is used as is.
const CREATE_LABEL_NAMES: Record<string, string> = {
  WO: "Work Order",
  FR: "Fund Request",
};

function getCreateText(createLabel: string) {
  const label = createLabel.trim();
  if (/^create\b/i.test(label)) return label;
  return `Create ${CREATE_LABEL_NAMES[label] ?? label}`;
}

// Column header cells stick to the top of the table's scroll area. The background
// is on each cell (so rows never show through) and the bottom line is a shadow
// because collapsed table borders do not travel with a sticky cell.
const STICKY_HEAD = "sticky top-0 z-20 bg-cyan-200 shadow-[0_1px_2px_0_rgb(0_0_0/0.12)]";

// Footer text uses the plural record name, e.g. "Showing 1-10 of 42 tenders".
// Derived from the page title ("Tenders" -> "tenders", "Client Listing" -> "clients").
function getRecordLabel(title?: string) {
  const base = (title ?? "").replace(/\s+listing$/i, "").trim().toLowerCase();
  if (!base) return "records";
  return base.endsWith("s") ? base : `${base}s`;
}

// Page buttons to show: all of them when there are few, otherwise the first,
// the last and the pages around the current one, with "..." in the gaps.
type PageItem = number | "ellipsis-start" | "ellipsis-end";

function getPageItems(page: number, totalPages: number): PageItem[] {
  const last = Math.max(1, totalPages);
  if (last <= 7) return Array.from({ length: last }, (_, i) => i + 1);

  let start = Math.max(2, page - 1);
  let end = Math.min(last - 1, page + 1);
  if (page <= 3) {
    start = 2;
    end = 4;
  } else if (page >= last - 2) {
    start = last - 3;
    end = last - 1;
  }

  const items: PageItem[] = [1];
  if (start > 2) items.push("ellipsis-start");
  for (let i = start; i <= end; i += 1) items.push(i);
  if (end < last - 1) items.push("ellipsis-end");
  items.push(last);
  return items;
}

// Colours live in the inactive/active variants (not the base) so they never fight each other.
const PAGE_BTN =
  "inline-flex h-9 min-w-9 items-center justify-center rounded-md border px-3 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500 disabled:pointer-events-none disabled:opacity-50";
const PAGE_BTN_IDLE = "bg-white hover:bg-slate-50";
const PAGE_BTN_ACTIVE = "border-cyan-700 bg-cyan-700 text-white";

export interface ColumnDef<T> {
  key: string;
  label: string;
  width?: string;
  sortable?: boolean;
  render?: (value: any, row: T, index: number) => ReactNode;
}

interface DataTableProps<T> {
  data: T[];
  loading: boolean;
  columns: ColumnDef<T>[];
  page: number;
  totalPages: number;
  totalRecords: number;
  onPageChange: (page: number) => void;
  limit: number;
  onLimitChange: (limit: number) => void;
  limitOptions?: number[];
  searchValue: string;
  onSearchChange: (value: string) => void;
  searchPlaceholder?: string;
  onCreate?: () => void;
  createLabel?: string;
  onExport?: () => void;
  sortField?: string;
  sortOrder?: "asc" | "desc";
  onSort?: (field: string) => void;
  emptyMessage?: string;
  renderActions?: (row: T) => ReactNode;
  showTotalRecords?: boolean;
  title?: string;
  /** Optional custom control(s) rendered in the toolbar, between the search box and the rows-per-page select. */
  filterSlot?: ReactNode;
  /**
   * Listing-page layout: the page header, toolbar and pagination stay in view and
   * only the table body scrolls (with a sticky column header). Defaults to true
   * when a `title` is given. Embedded tables (no title) keep flowing with the page
   * and just cap their height so the column header can still stick.
   */
  fillPage?: boolean;
  /** Plural name used in the footer ("Showing 1-10 of 42 <recordLabel>"). Defaults to one derived from `title`. */
  recordLabel?: string;
}

export default function DataTable<T>({
  data,
  loading,
  columns,
  page,
  totalPages,
  totalRecords,
  onPageChange,
  limit,
  onLimitChange,
  limitOptions = [5, 10, 20, 50],
  searchValue,
  onSearchChange,
  searchPlaceholder = "Search...",
  onCreate,
  createLabel = "Create",
  onExport,
  sortField,
  onSort,
  emptyMessage = "No records found",
  renderActions,
  showTotalRecords = true,
  title,
  filterSlot,
  fillPage,
  recordLabel,
}: DataTableProps<T>) {
  const fill = fillPage ?? !!title;
  const lastPage = Math.max(1, totalPages || 1);
  const rangeStart = totalRecords === 0 ? 0 : (page - 1) * limit + 1;
  const rangeEnd = Math.min(page * limit, totalRecords);
  const label = recordLabel ?? getRecordLabel(title);
  const hasActions = !!renderActions;
  const totalColumns = columns.length + (hasActions ? 1 : 0);

  const handleSort = (key: string) => {
    if (!onSort) return;

    if (sortField === key) {
      onSort(key);
    } else {
      onSort(key);
    }
  };

  return (
    <section
      className={
        fill
          ? // Exactly the visible area under the 4rem NavBar, so the page itself never scrolls.
            `flex h-[calc(100dvh-4rem)] min-h-[26rem] min-w-0 max-w-full flex-col gap-3 p-2 sm:p-3 lg:p-4 ${onCreate ? "pb-20 sm:pb-3 lg:pb-4" : ""}`
          : `min-w-0 max-w-full space-y-3 p-2 sm:p-3 lg:p-4 ${onCreate ? "pb-24 sm:pb-24 lg:pb-24" : ""}`
      }
      aria-busy={loading}
    >
      {title && (
        <h1 className="sticky top-0 z-30 shrink-0 bg-gradient-to-r from-cyan-300 to-cyan-900 text-white text-center py-2 px-14 sm:px-20 rounded-md text-lg font-semibold shadow-md">
          {title}
          <span className="absolute right-2 top-1/2 -translate-y-1/2 text-base font-medium">
            <PageBack />
          </span>
        </h1>
      )}

      {/* Toolbar */}
      <div className="flex shrink-0 flex-col justify-between gap-3 rounded-xl border bg-white p-3 shadow-sm md:flex-row md:flex-wrap md:items-center">
        <div className="relative min-w-0 w-full md:w-auto md:flex-1 md:basis-64">
          <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder={searchPlaceholder}
            value={searchValue}
            onChange={(e) => {
              onSearchChange(e.target.value);
              onPageChange(1);
            }}
            className="pl-9 bg-white"
            aria-label={searchPlaceholder}
          />
        </div>

        <div className="flex justify-center w-full flex-wrap items-center gap-2 md:w-auto md:justify-end">
          {filterSlot}
        </div>

        <div className="flex justify-center w-full flex-wrap items-center gap-2 md:w-auto md:justify-end">
        
          <select
            className="border rounded-md px-2 py-1.5 text-sm h-9 w-16"
            value={limit}
            aria-label="Rows per page"
            onChange={(e) => {
              onLimitChange(Number(e.target.value));
              onPageChange(1);
            }}
          >
            {limitOptions.map((option) => (
              <option key={option} value={option}>{option}</option>
            ))}
          </select>

          {onExport && (
            <Button
              onClick={onExport}
              variant="ghost"
              size="icon"
              title="Export to Excel"
              aria-label="Export to Excel"
            >
              <FileSpreadsheet className="h-5 w-5 text-green-700" />
            </Button>
          )}
        </div>
      </div>

      {/* Table */}
      <div
        className={
          fill
            ? "flex min-h-0 min-w-0 max-w-full flex-col overflow-hidden rounded-xl border bg-white shadow-sm"
            : "min-w-0 max-w-full rounded-xl border bg-white shadow-sm"
        }
      >
        {/* The table's own wrapper is the scroll area (both axes), so the sticky
            column header sticks to it. */}
        <Table wrap containerClassName={fill ? "min-h-0 overflow-y-auto" : "max-h-[70dvh] overflow-y-auto"}>
          <TableHeader className="bg-cyan-200">
            <TableRow>
              {hasActions && (
                <TableHead className={`w-[60px] font-bold ${STICKY_HEAD}`}>Edit</TableHead>
              )}
              {columns.map((col) => (
                <TableHead
                  key={col.key}
                  className={`font-bold ${STICKY_HEAD} ${col.sortable ? "cursor-pointer" : ""}`}
                  style={{ width: col.width }}
                  onClick={() => col.sortable && handleSort(col.key)}
                >
                  <div className="flex items-center gap-1">
                    {col.label}
                    {col.sortable && (
                      <ArrowUpDown className="h-4 w-4 opacity-70" />
                    )}
                  </div>
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>

          <TableBody>
            {loading ? (
              <TableRow>
                <TableCell
                  colSpan={totalColumns}
                  className="text-center py-8 text-muted-foreground"
                >
                    <span className="inline-flex items-center gap-2">
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Loading records…
                    </span>
                </TableCell>
              </TableRow>
            ) : data.length > 0 ? (
              data.map((row, idx) => (
                <TableRow key={String((row as Record<string, unknown>)._id || idx)} className="hover:bg-muted/30">
                  {hasActions && (
                    <TableCell>{renderActions(row)}</TableCell>
                  )}
                  {columns.map((col) => (
                    <TableCell key={col.key} className="max-w-sm whitespace-normal break-words">
                      {col.render
                        ? col.render((row as Record<string, unknown>)[col.key], row, idx)
                        : String((row as Record<string, unknown>)[col.key] ?? "")}
                    </TableCell>
                  ))}
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell
                  colSpan={totalColumns}
                  className="text-center py-8 text-muted-foreground"
                >
                  <span className="inline-flex flex-col items-center gap-2">
                    <Inbox className="h-8 w-8 text-slate-400" />
                    <span>{emptyMessage}</span>
                    {onCreate && <span className="text-xs">Create a record to get started.</span>}
                  </span>
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      {/* Pagination */}
      <div className={`flex shrink-0 flex-col items-center justify-between gap-3 rounded-xl border bg-white p-3 sm:flex-row ${fill && onCreate ? "sm:pr-20" : ""}`}>
        {showTotalRecords && (
          <div className="text-sm text-muted-foreground">
            Showing {totalRecords === 0 ? 0 : `${rangeStart}–${rangeEnd}`} of {totalRecords} {label}
          </div>
        )}
        <nav
          aria-label="Pagination"
          className="flex max-w-full flex-wrap items-center justify-center gap-1.5 sm:justify-end"
        >
          <button
            type="button"
            className={`${PAGE_BTN} ${PAGE_BTN_IDLE}`}
            disabled={page <= 1}
            onClick={() => onPageChange(Math.max(1, page - 1))}
          >
            Prev
          </button>

          {getPageItems(page, lastPage).map((item) =>
            typeof item === "number" ? (
              <button
                key={item}
                type="button"
                className={`${PAGE_BTN} ${item === page ? PAGE_BTN_ACTIVE : PAGE_BTN_IDLE}`}
                aria-label={`Page ${item}`}
                aria-current={item === page ? "page" : undefined}
                onClick={() => item !== page && onPageChange(item)}
              >
                {item}
              </button>
            ) : (
              <span key={item} className="px-1 text-sm text-muted-foreground" aria-hidden="true">
                …
              </span>
            )
          )}

          <button
            type="button"
            className={`${PAGE_BTN} ${PAGE_BTN_IDLE}`}
            disabled={page >= lastPage}
            onClick={() => onPageChange(Math.min(lastPage, page + 1))}
          >
            Next
          </button>
        </nav>
      </div>

      {/* Floating "+" create button - bottom right corner of the page.
          The wrapper is exactly the size of the round button, so it never covers
          the pagination. The label is positioned outside it, ignores the pointer,
          and shows on hover / keyboard focus of the button. */}
      {onCreate && (
        <div className="group fixed bottom-6 right-6 z-40 size-14">
          <button
            type="button"
            onClick={onCreate}
            title={getCreateText(createLabel)}
            aria-label={getCreateText(createLabel)}
            className="flex size-14 items-center justify-center rounded-full bg-linear-to-r from-cyan-300 to-cyan-900 text-white shadow-lg outline-none transition-transform duration-200 hover:scale-110 hover:shadow-xl focus-visible:ring-2 focus-visible:ring-cyan-500 focus-visible:ring-offset-2"
          >
            <Plus className="size-7" strokeWidth={2.5} />
          </button>
          <span
            role="tooltip"
            className="pointer-events-none absolute right-full top-1/2 mr-3 -translate-y-1/2 translate-x-2 whitespace-nowrap rounded-md bg-cyan-900 px-3 py-1.5 text-sm font-medium text-white opacity-0 shadow-lg transition-all duration-200 group-focus-within:translate-x-0 group-focus-within:opacity-100 group-hover:translate-x-0 group-hover:opacity-100"
          >
            {getCreateText(createLabel)}
          </span>
        </div>
      )}
    </section>
  );
}