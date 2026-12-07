"use client";

// "Unsaved changes" guard for the Create pages (Fund Request, Receivable,
// Work Order, Tender).
//
// While a create form has details typed into it, leaving the page - through a
// sidebar link, the Back link, the browser Back button, a header menu item or
// the form's Cancel button - opens a dialog with three choices:
//   Clear Fields -> empties the form (and any saved draft) and continues
//   Stay         -> closes the dialog; the page and every detail stay as they are
//   Save Draft   -> keeps the details in this browser (nothing is created) and continues
//
// NavigationGuardProvider lives once in the (main) layout. Each create page calls
// useFormDraftGuard(...), which also restores a saved draft when the form opens.

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { usePathname, useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { clearDraft, draftKey, loadDraft, saveDraft } from "@/lib/formDraft";
import { clearDraftFiles, loadDraftFiles, saveDraftFiles } from "@/lib/formDraftFiles";

type Guard = {
  isDirty: boolean;
  hasFiles: boolean;
  onClear: () => void;
  onSaveDraft: () => boolean;
};

type Pending = {
  /** Continues the navigation the person asked for. */
  run: () => void;
  /** Puts things back when the person chooses Stay. */
  onStay?: () => void;
};

type GuardContextValue = {
  registerGuard: (guard: Guard) => void;
  unregisterGuard: () => void;
  guardedPush: (href: string) => void;
};

const NavigationGuardContext = createContext<GuardContextValue | null>(null);

export function NavigationGuardProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();

  const guardRef = useRef<Guard | null>(null);
  // Set once the person picked "Clear Fields" / "Save Draft", so the navigation
  // that follows is not stopped a second time.
  const releasedRef = useRef(false);
  // The browser-Back "trap" entry is added once per page visit.
  const trapAddedRef = useRef(false);

  const [active, setActive] = useState(false);
  const [hasFiles, setHasFiles] = useState(false);
  const [pending, setPending] = useState<Pending | null>(null);

  const isBlocking = useCallback(() => !!guardRef.current?.isDirty && !releasedRef.current, []);

  const registerGuard = useCallback((guard: Guard) => {
    guardRef.current = guard;
    setActive(guard.isDirty);
    setHasFiles(guard.hasFiles);
  }, []);

  const unregisterGuard = useCallback(() => {
    guardRef.current = null;
    setActive(false);
    setHasFiles(false);
  }, []);

  const request = useCallback(
    (next: Pending) => {
      if (isBlocking()) setPending(next);
      else next.run();
    },
    [isBlocking],
  );

  const guardedPush = useCallback(
    (href: string) => request({ run: () => router.push(href) }),
    [request, router],
  );

  // A new page was reached - start fresh.
  useEffect(() => {
    releasedRef.current = false;
    trapAddedRef.current = false;
  }, [pathname]);

  // Sidebar links, the Back link and any other in-app <a> link.
  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (!isBlocking()) return;
      if (event.defaultPrevented || event.button !== 0) return;
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;

      const anchor = (event.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!anchor) return;
      if (anchor.target && anchor.target !== "_self") return;
      if (anchor.hasAttribute("download")) return;

      let url: URL;
      try {
        url = new URL(anchor.href, window.location.href);
      } catch {
        return;
      }
      if (url.origin !== window.location.origin) return;
      if (url.pathname.startsWith("/api/")) return;
      if (url.pathname === window.location.pathname && url.search === window.location.search) return;

      event.preventDefault();
      event.stopPropagation();
      const target = `${url.pathname}${url.search}${url.hash}`;
      request({ run: () => router.push(target) });
    };

    // Capture phase: runs before the Link component's own click handler.
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, [isBlocking, request, router]);

  // Browser Back button. While the form has details, one extra history entry is
  // added; pressing Back lands on the real page entry, which we catch here.
  useEffect(() => {
    if (!active) return;

    if (!trapAddedRef.current) {
      trapAddedRef.current = true;
      window.history.pushState(window.history.state, "", window.location.href);
    }

    const onPopState = () => {
      if (!isBlocking()) return;
      request({
        run: () => window.history.back(),
        onStay: () => window.history.pushState(window.history.state, "", window.location.href),
      });
    };

    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, [active, isBlocking, request]);

  const decide = (choice: "clear" | "stay" | "draft") => {
    const current = pending;
    setPending(null);
    if (!current) return;

    if (choice === "stay") {
      current.onStay?.();
      return;
    }

    const guard = guardRef.current;
    if (choice === "draft") {
      const saved = guard ? guard.onSaveDraft() : true;
      if (!saved) {
        toast.error("The draft could not be saved in this browser. You are still on the form.");
        current.onStay?.();
        return;
      }
      toast.success("Draft saved. It will be restored when you open this form again.");
    } else {
      guard?.onClear();
    }

    releasedRef.current = true;
    current.run();
  };

  const value = useMemo<GuardContextValue>(
    () => ({ registerGuard, unregisterGuard, guardedPush }),
    [registerGuard, unregisterGuard, guardedPush],
  );

  return (
    <NavigationGuardContext.Provider value={value}>
      {children}

      <Dialog open={!!pending} onOpenChange={(open) => { if (!open) decide("stay"); }}>
        <DialogContent className="sm:max-w-md" showCloseButton={false}>
          <DialogHeader>
            <DialogTitle>Leave this page?</DialogTitle>
            <DialogDescription>
              You have entered details in this form that are not saved yet.
            </DialogDescription>
          </DialogHeader>

          <ul className="space-y-1.5 text-sm text-slate-600">
            <li><span className="font-semibold text-slate-800">Clear Fields</span> – empty the form and leave.</li>
            <li><span className="font-semibold text-slate-800">Stay</span> – keep editing with all your details.</li>
            <li><span className="font-semibold text-slate-800">Save Draft</span> – keep the details for later and leave. Nothing is created until you submit the form.</li>
          </ul>
          {hasFiles && (
            <p className="text-xs text-amber-700">Attached files cannot be saved in a draft - you will need to attach them again.</p>
          )}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              className="border-red-300 text-red-700 hover:bg-red-50"
              onClick={() => decide("clear")}
            >
              Clear Fields
            </Button>
            <Button type="button" variant="outline" onClick={() => decide("stay")}>
              Stay
            </Button>
            <Button type="button" className="bg-cyan-900 text-white hover:bg-cyan-700" onClick={() => decide("draft")}>
              Save Draft
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </NavigationGuardContext.Provider>
  );
}

/**
 * router.push that first asks about unsaved details when a create form is open.
 * Works like a plain router.push everywhere else.
 */
export function useGuardedPush() {
  const ctx = useContext(NavigationGuardContext);
  const router = useRouter();
  return useCallback(
    (href: string) => {
      if (ctx) ctx.guardedPush(href);
      else router.push(href);
    },
    [ctx, router],
  );
}

type DraftGuardOptions<T> = {
  /** Unique name of the form, e.g. "fund-request". */
  module: string;
  /** Pass false to switch the guard off (e.g. the receivable form in edit mode). */
  enabled?: boolean;
  /** Everything that should be kept in the draft (no files, no auto-filled fields). */
  values: T;
  /** True when the person has typed / selected something. */
  isDirty: boolean;
  /** True when files are attached (they are not kept in a draft). */
  hasFiles?: boolean;
  /**
   * Optional. Pass the attached files to keep them in the draft too (stored in
   * this browser's IndexedDB). Forms that leave it out behave as before.
   */
  files?: File[];
  /** Used with `files`: puts the files of a saved draft back into the form. */
  onRestoreFiles?: (files: File[]) => void;
  /** Puts a saved draft back into the form. */
  onRestore: (draft: T) => void;
  /** Empties the form. */
  onClear: () => void;
};

/**
 * Hook for a create page: asks before leaving with unsaved details, saves /
 * restores a draft, and exposes guardedPush (for Cancel) and discardDraft
 * (call it once the record has really been created).
 */
export function useFormDraftGuard<T>({
  module,
  enabled = true,
  values,
  isDirty,
  hasFiles = false,
  files,
  onRestoreFiles,
  onRestore,
  onClear,
}: DraftGuardOptions<T>) {
  const ctx = useContext(NavigationGuardContext);
  const guardedPush = useGuardedPush();
  const { data: session } = useSession();

  const orgId = session?.user?.orgId;
  const userId = session?.user?.username ?? session?.user?.id;
  const key = enabled && orgId && userId ? draftKey(module, String(orgId), String(userId)) : null;

  // Always call the newest versions of these from the stored callbacks.
  const latest = useRef({ values, onRestore, onClear, files, onRestoreFiles });
  useEffect(() => {
    latest.current = { values, onRestore, onClear, files, onRestoreFiles };
  });

  // Tracks a draft whose files are kept in sync with the form (only for forms
  // that pass `files`): `draftLive` = a saved draft exists, `syncReady` = it has
  // finished restoring, so later edits (e.g. removing a file) are written back.
  const draftLive = useRef(false);
  const syncReady = useRef(false);

  // Restore a saved draft once, when the form opens.
  const restoredKey = useRef<string | null>(null);
  useEffect(() => {
    if (!key || restoredKey.current === key) return;
    restoredKey.current = key;
    const saved = loadDraft<T>(key);
    if (saved) {
      latest.current.onRestore(saved.values);
      toast.info("Your saved draft has been restored.");
      draftLive.current = true;
      if (latest.current.onRestoreFiles) {
        loadDraftFiles(key).then((restored) => {
          if (restored.length > 0) latest.current.onRestoreFiles?.(restored);
          syncReady.current = true;
        });
      }
    }
  }, [key]);

  // Tell the provider what to do for this form (kept current on every render).
  useEffect(() => {
    if (!ctx || !enabled) return;
    ctx.registerGuard({
      isDirty,
      hasFiles,
      onClear: () => {
        latest.current.onClear();
        if (key) {
          clearDraft(key);
          if (latest.current.files) void clearDraftFiles(key);
        }
        draftLive.current = false;
      },
      onSaveDraft: () => {
        if (!key) return false;
        const saved = saveDraft(key, latest.current.values);
        if (saved) draftLive.current = true;
        if (saved && latest.current.files) {
          void saveDraftFiles(key, latest.current.files);
        }
        return saved;
      },
    });
  });

  useEffect(() => {
    if (!ctx || !enabled) return;
    return () => ctx.unregisterGuard();
  }, [ctx, enabled]);

  // After a draft was restored, keep its files in step with the form: removing
  // or adding a file updates the stored draft, and emptying the whole form
  // removes the draft, so old files never come back.
  useEffect(() => {
    if (!key || !files || !draftLive.current || !syncReady.current) return;
    if (!isDirty) {
      clearDraft(key);
      void clearDraftFiles(key);
      draftLive.current = false;
      return;
    }
    void saveDraftFiles(key, files);
  }, [files, isDirty, key]);

  const discardDraft = useCallback(() => {
    if (!key) return;
    clearDraft(key);
    if (latest.current.files) void clearDraftFiles(key);
    draftLive.current = false;
  }, [key]);

  return { guardedPush, discardDraft };
}