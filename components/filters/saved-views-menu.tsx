"use client";

import { useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Bookmark, BookmarkPlus, Trash2 } from "lucide-react";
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Field } from "@/components/form/field";
import { createSavedView, deleteSavedView } from "@/lib/actions/saved-views";
import type { SavedViewPage } from "@/lib/constants";
import {
  activeFilterCount,
  filtersToRecord,
  filtersToSearchParams,
  parseFilters,
  type Filters,
} from "@/lib/filters";

export type SavedView = { id: string; name: string; params: unknown };

export function SavedViewsMenu({
  page,
  views,
  current,
}: {
  page: SavedViewPage;
  views: SavedView[];
  current: Filters;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [saving, setSaving] = useState(false);

  const applyView = (view: SavedView) => {
    const filters = parseFilters((view.params ?? {}) as Record<string, string | string[]>);
    const qs = filtersToSearchParams(filters).toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname);
  };

  const save = async () => {
    setSaving(true);
    const res = await createSavedView({ name, page, params: filtersToRecord(current) });
    setSaving(false);
    if (!res.ok) return toast.error(res.error);
    toast.success(`Saved view "${res.data.name}"`);
    setOpen(false);
    setName("");
  };

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="outline" size="sm" className="h-8">
            <Bookmark className="size-3.5" aria-hidden /> Views
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-60">
          <DropdownMenuLabel>Saved views</DropdownMenuLabel>
          {views.length === 0 ? (
            <p className="px-2 py-1.5 text-xs text-muted-foreground">No saved views yet.</p>
          ) : (
            views.map((v) => (
              <div key={v.id} className="flex items-center">
                <DropdownMenuItem className="flex-1" onSelect={() => applyView(v)}>
                  {v.name}
                </DropdownMenuItem>
                <Button
                  variant="ghost"
                  size="icon"
                  className="size-7"
                  aria-label={`Delete view ${v.name}`}
                  onClick={async () => {
                    const res = await deleteSavedView({ id: v.id });
                    if (res.ok) toast.success("View deleted");
                    else toast.error(res.error);
                  }}
                >
                  <Trash2 className="size-3.5" />
                </Button>
              </div>
            ))
          )}
          <DropdownMenuSeparator />
          <DropdownMenuItem
            disabled={activeFilterCount(current) === 0}
            onSelect={() => setOpen(true)}
          >
            <BookmarkPlus className="size-4" aria-hidden /> Save current filters…
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Save view</DialogTitle>
            <DialogDescription>Give this filter combination a name.</DialogDescription>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void save();
            }}
          >
            <Field id="view-name" label="Name">
              <Input
                id="view-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={80}
                autoFocus
              />
            </Field>
            <DialogFooter className="mt-4">
              <Button type="submit" disabled={saving || !name.trim()}>
                {saving ? "Saving…" : "Save view"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
