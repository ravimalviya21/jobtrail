"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { MoreHorizontal, Pencil, Star, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { ResumeFormDialog } from "@/components/resumes/resume-form-dialog";
import { deleteResume, setDefaultResume } from "@/lib/actions/resumes";
import type { Tables } from "@/lib/database.types";

export function ResumeActions({
  resume,
  usage,
  redirectOnDelete,
}: {
  resume: Tables<"resume_versions"> | { id: string; name: string; is_default: boolean };
  usage: number;
  redirectOnDelete?: string;
}) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const full = "user_id" in resume ? resume : undefined;

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            className="size-8"
            aria-label={`Actions for ${resume.name}`}
          >
            <MoreHorizontal className="size-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {!resume.is_default ? (
            <DropdownMenuItem
              onSelect={async () => {
                const res = await setDefaultResume({ id: resume.id });
                if (res.ok) toast.success(`${resume.name} is now your default`);
                else toast.error(res.error);
              }}
            >
              <Star className="size-4" aria-hidden /> Set as default
            </DropdownMenuItem>
          ) : null}
          {full ? (
            <DropdownMenuItem onSelect={() => setEditing(true)}>
              <Pencil className="size-4" aria-hidden /> Edit
            </DropdownMenuItem>
          ) : (
            <DropdownMenuItem onSelect={() => router.push(`/app/resumes/${resume.id}`)}>
              <Pencil className="size-4" aria-hidden /> Open / edit
            </DropdownMenuItem>
          )}
          <DropdownMenuItem variant="destructive" onSelect={() => setConfirming(true)}>
            <Trash2 className="size-4" aria-hidden /> Delete
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      {full ? <ResumeFormDialog resume={full} open={editing} onOpenChange={setEditing} /> : null}
      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        title={`Delete “${resume.name}”?`}
        description={
          usage > 0
            ? `This version is attached to ${usage} application(s). They'll be kept but will no longer show which resume was sent. The PDF is deleted too.`
            : "The PDF file is deleted too. This can't be undone."
        }
        onConfirm={async () => {
          const res = await deleteResume({ id: resume.id });
          if (!res.ok) {
            toast.error(res.error);
            return false;
          }
          toast.success("Resume deleted");
          if (redirectOnDelete) router.push(redirectOnDelete);
        }}
      />
    </>
  );
}
