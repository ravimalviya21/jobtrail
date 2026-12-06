"use client";

import { useTransition } from "react";
import { Database, Loader2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { clearSampleData, loadSampleData } from "@/lib/actions/settings";

export function LoadSampleDataButton({ variant = "outline" }: { variant?: "default" | "outline" }) {
  const [pending, startTransition] = useTransition();
  return (
    <Button
      variant={variant}
      disabled={pending}
      onClick={() =>
        startTransition(async () => {
          const res = await loadSampleData({});
          if (res.ok) toast.success("Sample data loaded: 8 companies and applications to explore");
          else toast.error(res.error);
        })
      }
    >
      {pending ? (
        <Loader2 className="size-4 animate-spin" aria-hidden />
      ) : (
        <Database className="size-4" aria-hidden />
      )}
      {pending ? "Loading…" : "Load sample data"}
    </Button>
  );
}

export function ClearSampleDataButton() {
  return (
    <ConfirmDialog
      title="Clear sample data?"
      description="Removes the sample companies, applications, resumes and contacts. Anything you created yourself stays (including sample companies you've added your own applications to)."
      confirmLabel="Clear sample data"
      onConfirm={async () => {
        const res = await clearSampleData({});
        if (!res.ok) {
          toast.error(res.error);
          return false;
        }
        toast.success("Sample data cleared");
      }}
      trigger={
        <Button variant="outline">
          <Trash2 className="size-4" aria-hidden /> Clear sample data
        </Button>
      }
    />
  );
}
