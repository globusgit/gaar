"use client"

import * as React from "react"

import { cn } from "@/lib/utils"

// `wrap` mode: the table always fits the screen width and never scrolls sideways.
//
// 1. If the columns fit, nothing changes: the table looks exactly as it normally does.
// 2. If they do not fit (smaller laptops), the whole table is scaled down
//    proportionally (CSS `zoom`) so it looks the same as on a big screen, just
//    smaller: same single-line cells, same "..." cut-offs, same hover previews.
// 3. If that would make the text unreadable (below MIN_ZOOM: small windows, tablets,
//    phones), the table is scaled only down to MIN_ZOOM and, for the rest, text wraps
//    and the columns share the width. Cells that already cut their text with "..."
//    (`truncate`) keep doing so (just a bit shorter).
const MIN_ZOOM = 0.55

const WRAP_FALLBACK_CLASSES =
  "[&[data-fit=wrap]_th]:whitespace-normal [&[data-fit=wrap]_th]:[overflow-wrap:anywhere] " +
  "[&[data-fit=wrap]_td:not(.truncate)]:whitespace-normal [&[data-fit=wrap]_td:not(.truncate)]:[overflow-wrap:anywhere] " +
  "[&[data-fit=wrap]_.truncate]:max-w-28 " +
  "[&[data-fit=wrap]_.min-w-max]:min-w-0 [&[data-fit=wrap]_.min-w-max]:flex-wrap"

function Table({
  className,
  containerClassName,
  wrap = false,
  ...props
}: React.ComponentProps<"table"> & {
  /** Extra classes for the scroll wrapper around the table (e.g. to cap its height). */
  containerClassName?: string
  /** Fit the table to the screen width instead of scrolling it sideways. */
  wrap?: boolean
}) {
  const containerRef = React.useRef<HTMLDivElement>(null)
  const tableRef = React.useRef<HTMLTableElement>(null)

  // Idempotent: always starts from the table's normal layout, measures it, then
  // applies the smallest adjustment needed. Safe to call repeatedly.
  const fit = React.useCallback(() => {
    const container = containerRef.current
    const table = tableRef.current
    if (!container || !table) return

    table.style.zoom = ""
    table.style.width = ""
    table.style.tableLayout = ""
    table.removeAttribute("data-fit")

    const available = container.clientWidth
    if (available <= 0) return

    // Width the table needs to show every cell on a single line (the large-screen look).
    table.style.width = "max-content"
    const natural = table.scrollWidth
    table.style.width = ""
    if (natural <= available + 1) return

    const scale = available / natural
    const zoomSupported =
      typeof CSS !== "undefined" && typeof CSS.supports === "function" && CSS.supports("zoom", "1")

    if (zoomSupported && scale >= MIN_ZOOM) {
      table.style.width = `${natural}px`
      table.style.zoom = String(Math.floor(scale * 1000) / 1000)
      return
    }

    table.setAttribute("data-fit", "wrap")
    if (zoomSupported) {
      const virtual = Math.floor(available / MIN_ZOOM)
      table.style.width = `${virtual}px`
      table.style.zoom = String(MIN_ZOOM)
      if (table.scrollWidth > virtual + 1) table.style.tableLayout = "fixed"
      return
    }
    table.style.tableLayout = "fixed"
  }, [])

  React.useLayoutEffect(() => {
    if (wrap) fit()
  })

  React.useEffect(() => {
    if (!wrap) return
    const container = containerRef.current
    const table = tableRef.current
    if (!container || !table || typeof ResizeObserver === "undefined") return
    const observer = new ResizeObserver(() => fit())
    observer.observe(container)
    observer.observe(table)
    return () => observer.disconnect()
  }, [wrap, fit])

  return (
    <div
      ref={containerRef}
      data-slot="table-container"
      className={cn(
        "relative min-w-0 w-full max-w-full overflow-x-auto",
        wrap && "overflow-x-hidden",
        containerClassName
      )}
    >
      <table
        ref={tableRef}
        data-slot="table"
        className={cn(
          "w-full caption-bottom text-sm",
          wrap && WRAP_FALLBACK_CLASSES,
          className
        )}
        {...props}
      />
    </div>
  )
}

function TableHeader({ className, ...props }: React.ComponentProps<"thead">) {
  return (
    <thead
      data-slot="table-header"
      className={cn("[&_tr]:border-b", className)}
      {...props}
    />
  )
}

function TableBody({ className, ...props }: React.ComponentProps<"tbody">) {
  return (
    <tbody
      data-slot="table-body"
      className={cn("[&_tr:last-child]:border-0", className)}
      {...props}
    />
  )
}

function TableFooter({ className, ...props }: React.ComponentProps<"tfoot">) {
  return (
    <tfoot
      data-slot="table-footer"
      className={cn(
        "border-t bg-muted/50 font-medium [&>tr]:last:border-b-0",
        className
      )}
      {...props}
    />
  )
}

function TableRow({ className, ...props }: React.ComponentProps<"tr">) {
  return (
    <tr
      data-slot="table-row"
      className={cn(
        "border-b transition-colors hover:bg-muted/50 has-aria-expanded:bg-muted/50 data-[state=selected]:bg-muted",
        className
      )}
      {...props}
    />
  )
}

function TableHead({ className, ...props }: React.ComponentProps<"th">) {
  return (
    <th
      data-slot="table-head"
      className={cn(
        "h-10 px-2 text-left align-middle font-medium whitespace-nowrap text-foreground [&:has([role=checkbox])]:pr-0",
        className
      )}
      {...props}
    />
  )
}

function TableCell({ className, ...props }: React.ComponentProps<"td">) {
  return (
    <td
      data-slot="table-cell"
      className={cn(
        "p-2 align-middle whitespace-nowrap [&:has([role=checkbox])]:pr-0",
        className
      )}
      {...props}
    />
  )
}

function TableCaption({
  className,
  ...props
}: React.ComponentProps<"caption">) {
  return (
    <caption
      data-slot="table-caption"
      className={cn("mt-4 text-sm text-muted-foreground", className)}
      {...props}
    />
  )
}

export {
  Table,
  TableHeader,
  TableBody,
  TableFooter,
  TableHead,
  TableRow,
  TableCell,
  TableCaption,
}