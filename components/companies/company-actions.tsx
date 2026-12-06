"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { MoreHorizontal, Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { CompanyFormDialog } from "@/components/companies/company-form-dialog";
import { deleteCompany } from "@/lib/actions/companies";
import type { Tables } from "@/lib/database.types";

/** Edit/Delete for a company: a "⋯" menu (rows) or two buttons (detail page). */
export function CompanyActions({
  company,
  applicationCount,
  layout = "menu",
  redirectOnDelete,
}: {
  company: Tables<"companies">;
  applicationCount: number;
  layout?: "menu" | "buttons";
  redirectOnDelete?: string;
}) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [confirming, setConfirming] = useState(false);

  const onDelete = async () => {
    const res = await deleteCompany({ id: company.id });
    if (!res.ok) {
      toast.error(res.error);
      return false;
    }
    toast.success(`Deleted ${company.name}`);
    if (redirectOnDelete) router.push(redirectOnDelete);
  };

  return (
    <>
      {layout === "menu" ? (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="size-8"
              aria-label={`Actions for ${company.name}`}
            >
              <MoreHorizontal className="size-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onSelect={() => setEditing(true)}>
              <Pencil className="size-4" aria-hidden /> Edit
            </DropdownMenuItem>
            <DropdownMenuItem variant="destructive" onSelect={() => setConfirming(true)}>
              <Trash2 className="size-4" aria-hidden /> Delete
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      ) : (
        <>
          <Button variant="outline" onClick={() => setEditing(true)}>
            <Pencil className="size-4" aria-hidden /> Edit
          </Button>
          <Button variant="outline" onClick={() => setConfirming(true)}>
            <Trash2 className="size-4" aria-hidden /> Delete
          </Button>
        </>
      )}
      <CompanyFormDialog company={company} open={editing} onOpenChange={setEditing} />
      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        title={`Delete ${company.name}?`}
        description={
          applicationCount > 0
            ? `This also deletes its ${applicationCount} application(s), their interview rounds and history. Contacts are kept.`
            : "This can't be undone."
        }
        onConfirm={onDelete}
      />
    </>
  );
}
