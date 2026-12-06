"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, Building2, ImageUp, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  SCREENSHOT_MAX_BYTES,
  SCREENSHOT_MAX_EDGE,
  SCREENSHOT_MEDIA_TYPES,
} from "@/lib/ai/company-extract";
import { downscaleImage } from "@/lib/image-resize";
import { cn } from "@/lib/utils";

type Saved = { id: string; name: string };
type Result = { created: Saved[]; existing: Saved[] };

const ACCEPT = SCREENSHOT_MEDIA_TYPES.join(",");

/** Upload, drop or paste a screenshot; Claude reads the companies and they're added to the list. */
export function ScreenshotImportDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<Result | null>(null);

  const reset = useCallback(() => {
    setFile(null);
    setError(null);
    setResult(null);
    setPreview((p) => {
      if (p) URL.revokeObjectURL(p);
      return null;
    });
  }, []);

  const choose = useCallback((f: File | null | undefined) => {
    if (!f) return;
    setResult(null);
    if (!(SCREENSHOT_MEDIA_TYPES as readonly string[]).includes(f.type)) {
      setError("Choose a PNG, JPEG, WebP or GIF image.");
      return;
    }
    setError(null);
    setFile(f);
    setPreview((p) => {
      if (p) URL.revokeObjectURL(p);
      return URL.createObjectURL(f);
    });
  }, []);

  // Paste a screenshot straight from the clipboard while the dialog is open.
  useEffect(() => {
    if (!open) return;
    const onPaste = (e: ClipboardEvent) => {
      const item = [...(e.clipboardData?.items ?? [])].find((i) => i.type.startsWith("image/"));
      const pasted = item?.getAsFile();
      if (pasted) {
        e.preventDefault();
        choose(pasted);
      }
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, [open, choose]);

  async function submit() {
    if (!file) return;
    setPending(true);
    setError(null);
    try {
      const image = await downscaleImage(file, SCREENSHOT_MAX_EDGE).catch(() => file);
      if (image.size > SCREENSHOT_MAX_BYTES) {
        setError("The screenshot must be 5 MB or smaller.");
        return;
      }
      const body = new FormData();
      body.append("file", image, file.name || "screenshot");
      const res = await fetch("/api/ai/company-screenshot", { method: "POST", body });
      const json = (await res.json().catch(() => null)) as
        { ok: true; data: Result } | { ok: false; error: string } | null;
      if (!json || !json.ok) {
        setError(json?.error ?? `Request failed (${res.status})`);
        return;
      }
      setResult(json.data);
      const { created, existing } = json.data;
      if (created.length) {
        toast.success(
          created.length === 1
            ? `Added ${created[0].name}`
            : `Added ${created.length} companies from the screenshot`,
        );
        router.refresh();
      } else {
        toast.info(
          existing.length === 1
            ? `${existing[0].name} is already in your list`
            : "These companies are already in your list",
        );
      }
    } catch {
      setError("Couldn't reach the server. Check your connection and try again.");
    } finally {
      setPending(false);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (pending) return;
        if (!o) reset();
        onOpenChange(o);
      }}
    >
      <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Add companies from a screenshot</DialogTitle>
          <DialogDescription>
            A company page, LinkedIn profile, job post or a list of companies. Claude reads the
            names and details and adds them to your list; ones you already track are skipped.
          </DialogDescription>
        </DialogHeader>

        {result ? (
          <ResultList result={result} onNavigate={() => onOpenChange(false)} />
        ) : (
          <div className="grid gap-3">
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragging(false);
                choose(e.dataTransfer.files[0]);
              }}
              disabled={pending}
              className={cn(
                "flex min-h-40 flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed p-4 text-center text-sm text-muted-foreground transition-colors hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                dragging && "border-primary bg-muted/50",
              )}
            >
              {preview ? (
                // eslint-disable-next-line @next/next/no-img-element -- local blob preview
                <img
                  src={preview}
                  alt="Selected screenshot"
                  className="max-h-56 rounded border object-contain"
                />
              ) : (
                <>
                  <ImageUp className="size-8" aria-hidden />
                  <span>
                    <span className="font-medium text-foreground">Choose a screenshot</span>, drop
                    it here, or paste it (⌘V / Ctrl+V)
                  </span>
                  <span className="text-xs">PNG, JPEG, WebP or GIF</span>
                </>
              )}
            </button>
            <input
              ref={inputRef}
              type="file"
              accept={ACCEPT}
              className="sr-only"
              aria-label="Screenshot file"
              onChange={(e) => {
                choose(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
            {file ? (
              <p className="text-xs text-muted-foreground">
                {file.name || "Pasted image"}. Click the image to choose a different one.
              </p>
            ) : null}
            {error ? (
              <Alert variant="destructive">
                <AlertCircle className="size-4" aria-hidden />
                <AlertTitle>Couldn&apos;t add companies</AlertTitle>
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            ) : null}
          </div>
        )}

        <DialogFooter>
          {result ? (
            <>
              <Button variant="outline" onClick={reset}>
                Add another
              </Button>
              <Button onClick={() => onOpenChange(false)}>Done</Button>
            </>
          ) : (
            <>
              <Button variant="outline" onClick={() => onOpenChange(false)} disabled={pending}>
                Cancel
              </Button>
              <Button onClick={submit} disabled={!file || pending}>
                {pending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
                {pending ? "Reading screenshot…" : "Add companies"}
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function ResultList({ result, onNavigate }: { result: Result; onNavigate: () => void }) {
  const section = (title: string, items: Saved[]) =>
    items.length ? (
      <div className="grid gap-1.5">
        <p className="text-sm font-medium">{title}</p>
        <ul className="grid gap-1">
          {items.map((c) => (
            <li key={c.id}>
              <Link
                href={`/app/companies/${c.id}`}
                onClick={onNavigate}
                className="inline-flex items-center gap-2 text-sm underline-offset-4 hover:underline"
              >
                <Building2 className="size-4 text-muted-foreground" aria-hidden />
                {c.name}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    ) : null;
  return (
    <div className="grid gap-4" role="status">
      {section(`Added (${result.created.length})`, result.created)}
      {section(`Already in your list (${result.existing.length})`, result.existing)}
      {result.created.length ? (
        <p className="text-xs text-muted-foreground">
          Check the details. Open a company to edit anything Claude got wrong.
        </p>
      ) : null}
    </div>
  );
}
