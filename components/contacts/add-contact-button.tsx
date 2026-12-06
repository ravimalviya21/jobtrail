"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ContactFormDialog } from "@/components/contacts/contact-form-dialog";

export function AddContactButton({
  label = "New contact",
  variant = "default",
  defaultCompanyId,
}: {
  label?: string;
  variant?: "default" | "outline";
  defaultCompanyId?: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant={variant} size="sm" onClick={() => setOpen(true)}>
        <Plus className="size-4" aria-hidden /> {label}
      </Button>
      <ContactFormDialog open={open} onOpenChange={setOpen} defaultCompanyId={defaultCompanyId} />
    </>
  );
}
