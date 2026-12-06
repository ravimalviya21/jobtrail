"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  InterviewFormDialog,
  type ApplicationOption,
} from "@/components/interviews/interview-form-dialog";

export function AddInterviewButton({
  applicationId,
  applications,
  nextRoundNumber,
  label = "Add round",
  variant = "default",
}: {
  applicationId?: string;
  applications?: ApplicationOption[];
  nextRoundNumber?: number;
  label?: string;
  variant?: "default" | "outline";
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant={variant} size="sm" onClick={() => setOpen(true)}>
        <Plus className="size-4" aria-hidden /> {label}
      </Button>
      <InterviewFormDialog
        applicationId={applicationId}
        applications={applications}
        nextRoundNumber={nextRoundNumber}
        open={open}
        onOpenChange={setOpen}
      />
    </>
  );
}
