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
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination";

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
}: DataTableProps<T>) {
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
      className={`min-w-0 max-w-full space-y-3 p-2 sm:p-3 lg:p-4 ${onCreate ? "pb-24 sm:pb-24 lg:pb-24" : ""}`}
      aria-busy={loading}
    >
      {title && (
        <h1 className="sticky top-0 z-30 bg-gradient-to-r from-cyan-300 to-cyan-900 text-white text-center py-2 px-14 sm:px-20 rounded-md text-lg font-semibold shadow-md">
          {title}
          <span className="absolute right-2 top-1/2 -translate-y-1/2 text-base font-medium">
            <PageBack />
          </span>
        </h1>
      )}

      {/* Toolbar */}
      <div className="flex flex-col justify-between gap-3 rounded-xl border bg-white p-3 shadow-sm md:flex-row md:flex-wrap md:items-center">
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
      <div className="min-w-0 max-w-full rounded-xl border bg-white shadow-sm">
        <Table>
          <TableHeader className="sticky top-0 bg-cyan-200 z-20 shadow-sm">
            <TableRow>
              {hasActions && (
                <TableHead className="w-[60px] font-bold">Edit</TableHead>
              )}
              {columns.map((col) => (
                <TableHead
                  key={col.key}
                  className={`font-bold ${col.sortable ? "cursor-pointer" : ""}`}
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
      <div className="flex flex-col items-center justify-between gap-3 rounded-xl border bg-white p-3 sm:flex-row">
        {showTotalRecords && (
          <div className="text-sm text-muted-foreground">
            Total Records: {totalRecords}
          </div>
        )}
        <Pagination className="mx-0 w-auto max-w-full overflow-x-auto">
          <PaginationContent>
            <PaginationItem>
              <PaginationPrevious
                onClick={() => onPageChange(Math.max(1, page - 1))}
                className={
                  page === 1 ? "pointer-events-none opacity-50" : "cursor-pointer"
                }
              />
            </PaginationItem>

            <PaginationItem>
              <span className="text-sm font-medium px-3 py-2">
                Page {page} of {totalPages || 1}
              </span>
            </PaginationItem>

            <PaginationItem>
              <PaginationNext
                onClick={() => onPageChange(Math.min(totalPages, page + 1))}
                className={
                  page >= totalPages
                    ? "pointer-events-none opacity-50"
                    : "cursor-pointer"
                }
              />
            </PaginationItem>
          </PaginationContent>
        </Pagination>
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