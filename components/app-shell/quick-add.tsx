"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Building2, FileText, ImageUp, ListChecks, Plus, Upload, UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ApplicationFormDialog } from "@/components/applications/application-form-dialog";
import { CompanyFormDialog } from "@/components/companies/company-form-dialog";
import { ContactFormDialog } from "@/components/contacts/contact-form-dialog";
import { ResumeFormDialog } from "@/components/resumes/resume-form-dialog";
import { ScreenshotImportDialog } from "@/components/companies/screenshot-import-dialog";

type Kind = "company" | "screenshot" | "application" | "resume" | "contact" | null;

/** Top-bar "+ Add" quick-create menu. */
export function QuickAdd({
  extraItems,
  aiEnabled = false,
}: {
  extraItems?: React.ReactNode;
  /** Shows "Companies from screenshot" (needs ANTHROPIC_API_KEY on the server). */
  aiEnabled?: boolean;
}) {
  const router = useRouter();
  const [open, setOpen] = useState<Kind>(null);
  const close = (o: boolean) => !o && setOpen(null);

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button size="sm">
            <Plus className="size-4" aria-hidden /> <span className="hidden sm:inline">Add</span>
            <span className="sr-only sm:hidden">Add</span>
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-52">
          <DropdownMenuItem onSelect={() => setOpen("application")}>
            <ListChecks className="size-4" aria-hidden /> Application
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => setOpen("company")}>
            <Building2 className="size-4" aria-hidden /> Company
          </DropdownMenuItem>
          {aiEnabled ? (
            <DropdownMenuItem onSelect={() => setOpen("screenshot")}>
              <ImageUp className="size-4" aria-hidden /> Companies from screenshot
            </DropdownMenuItem>
          ) : null}
          <DropdownMenuItem onSelect={() => setOpen("resume")}>
            <FileText className="size-4" aria-hidden /> Resume version
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => setOpen("contact")}>
            <UserPlus className="size-4" aria-hidden /> Contact
          </DropdownMenuItem>
          {extraItems}
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={() => router.push("/app/import")}>
            <Upload className="size-4" aria-hidden /> Import CSV
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <ApplicationFormDialog
        open={open === "application"}
        onOpenChange={close}
        onSaved={(id) => router.push(`/app/applications/${id}`)}
      />
      <CompanyFormDialog
        open={open === "company"}
        onOpenChange={close}
        onSaved={(c) => router.push(`/app/companies/${c.id}`)}
      />
      <ScreenshotImportDialog open={open === "screenshot"} onOpenChange={close} />
      <ResumeFormDialog open={open === "resume"} onOpenChange={close} />
      <ContactFormDialog open={open === "contact"} onOpenChange={close} />
    </>
  );
}
