"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ApplicationFormDialog } from "@/components/applications/application-form-dialog";
import type { ApplicationStatus } from "@/lib/constants";

export function AddApplicationButton({
  companyId,
  status,
  variant = "default",
  label = "Add application",
  navigate = false,
}: {
  companyId?: string;
  status?: ApplicationStatus;
  variant?: "default" | "outline" | "ghost";
  label?: string;
  navigate?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const router = useRouter();
  return (
    <>
      <Button variant={variant} onClick={() => setOpen(true)}>
        <Plus className="size-4" aria-hidden /> {label}
      </Button>
      <ApplicationFormDialog
        open={open}
        onOpenChange={setOpen}
        defaultCompanyId={companyId}
        defaultStatus={status}
        onSaved={navigate ? (id) => router.push(`/app/applications/${id}`) : undefined}
      />
    </>
  );
}
