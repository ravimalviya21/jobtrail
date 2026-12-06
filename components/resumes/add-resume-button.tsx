"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ResumeFormDialog } from "@/components/resumes/resume-form-dialog";

export function AddResumeButton({
  variant = "default",
  label = "New version",
}: {
  variant?: "default" | "outline";
  label?: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant={variant} onClick={() => setOpen(true)}>
        <Plus className="size-4" aria-hidden /> {label}
      </Button>
      <ResumeFormDialog open={open} onOpenChange={setOpen} />
    </>
  );
}
