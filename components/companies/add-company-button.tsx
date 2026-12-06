"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CompanyFormDialog } from "@/components/companies/company-form-dialog";

export function AddCompanyButton({ variant = "default" }: { variant?: "default" | "outline" }) {
  const [open, setOpen] = useState(false);
  const router = useRouter();
  return (
    <>
      <Button variant={variant} onClick={() => setOpen(true)}>
        <Plus className="size-4" aria-hidden /> Add company
      </Button>
      <CompanyFormDialog
        open={open}
        onOpenChange={setOpen}
        onSaved={(c) => router.push(`/app/companies/${c.id}`)}
      />
    </>
  );
}
