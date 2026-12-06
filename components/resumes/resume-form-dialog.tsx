"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { FileText } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Field, fieldAria } from "@/components/form/field";
import { createResume, updateResume } from "@/lib/actions/resumes";
import type { Tables } from "@/lib/database.types";
import { applyFieldErrors, errorOf, joinList } from "@/lib/form-utils";
import { checkResumeFile, resumeFieldsSchema } from "@/lib/validations/resume";

type Resume = Tables<"resume_versions">;

export function ResumeFormDialog({
  resume,
  open,
  onOpenChange,
}: {
  resume?: Resume;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const router = useRouter();
  const [file, setFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState<string>();
  const [removeFile, setRemoveFile] = useState(false);
  const form = useForm({
    resolver: zodResolver(resumeFieldsSchema),
    values: {
      name: resume?.name ?? "",
      description: resume?.description ?? "",
      tags: joinList(resume?.tags),
      external_url: resume?.external_url ?? "",
      is_default: resume?.is_default ?? false,
      resume_text: resume?.extracted_text ?? "",
    },
  });
  const { errors, isSubmitting } = form.formState;
  const err = (n: string) => errorOf(errors, n);
  const hasExistingFile = Boolean(resume?.file_path) && !removeFile;

  const onSubmit = form.handleSubmit(async (values) => {
    if (!file && !hasExistingFile && !values.external_url) {
      setFileError("Upload a PDF, paste a link, or both.");
      return;
    }
    const fd = new FormData();
    fd.set("name", values.name);
    fd.set("description", values.description ?? "");
    fd.set("tags", (values.tags ?? []).join(","));
    fd.set("external_url", values.external_url ?? "");
    fd.set("is_default", values.is_default ? "true" : "false");
    fd.set("resume_text", values.resume_text ?? "");
    if (file) fd.set("file", file);
    if (resume) {
      fd.set("id", resume.id);
      fd.set("remove_file", removeFile ? "true" : "false");
    }
    const res = resume ? await updateResume(fd) : await createResume(fd);
    if (!res.ok) {
      applyFieldErrors(form.setError, res.fieldErrors);
      toast.error(res.error);
      return;
    }
    const created = res.data as { uploaded?: boolean; extracted?: boolean };
    if (!resume && created.uploaded && !created.extracted) {
      toast.warning(
        "Saved, but no text could be read from the PDF. Paste it on the resume page for AI matching.",
      );
    } else {
      toast.success(resume ? "Resume updated" : "Resume version added");
    }
    setFile(null);
    onOpenChange(false);
    if (!resume) {
      form.reset();
      router.push(`/app/resumes/${res.data.id}`);
    }
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{resume ? "Edit resume version" : "New resume version"}</DialogTitle>
          <DialogDescription>
            Upload a PDF (max 5 MB), paste a link (e.g. Google Drive), or both.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={onSubmit} className="grid gap-4" noValidate>
          <Field
            id="r-name"
            label="Name"
            required
            error={err("name")}
            description="e.g. Backend v3 – Fintech"
          >
            <Input {...fieldAria("r-name", err("name"))} {...form.register("name")} />
          </Field>
          <Field id="r-file" label="PDF file" error={fileError}>
            {hasExistingFile && !file ? (
              <div className="flex items-center gap-2 rounded-md border px-3 py-2 text-sm">
                <FileText className="size-4" aria-hidden />
                <span className="flex-1 truncate">{resume?.file_name ?? "Current PDF"}</span>
                <Button type="button" variant="ghost" size="sm" onClick={() => setRemoveFile(true)}>
                  Remove
                </Button>
              </div>
            ) : null}
            <Input
              id="r-file"
              type="file"
              accept="application/pdf,.pdf"
              aria-invalid={fileError ? true : undefined}
              onChange={(e) => {
                const f = e.target.files?.[0] ?? null;
                setFileError(undefined);
                if (f) {
                  const check = checkResumeFile(f);
                  if (!check.ok) {
                    setFileError(check.error);
                    e.target.value = "";
                    setFile(null);
                    return;
                  }
                }
                setFile(f);
              }}
            />
          </Field>
          <Field
            id="r-url"
            label="Link"
            error={err("external_url")}
            description="Optional if you upload a PDF."
          >
            <Input
              type="url"
              inputMode="url"
              placeholder="https://drive.google.com/…"
              {...fieldAria("r-url", err("external_url"))}
              {...form.register("external_url")}
            />
          </Field>
          <Field id="r-desc" label="Description" error={err("description")}>
            <Textarea
              rows={2}
              {...fieldAria("r-desc", err("description"))}
              {...form.register("description")}
            />
          </Field>
          <Field id="r-tags" label="Tags" description="Comma-separated" error={err("tags")}>
            <Input {...fieldAria("r-tags", err("tags"))} {...form.register("tags")} />
          </Field>
          <Field
            id="r-text"
            label="Resume text (for AI matching)"
            error={err("resume_text")}
            description={
              file
                ? "Will be extracted from the PDF."
                : "Extracted from the PDF automatically. If you only have a link, paste the text here."
            }
          >
            <Textarea
              rows={4}
              disabled={Boolean(file)}
              {...fieldAria("r-text", err("resume_text"))}
              {...form.register("resume_text")}
            />
          </Field>
          <Controller
            control={form.control}
            name="is_default"
            render={({ field }) => (
              <div className="flex items-center gap-2">
                <Checkbox
                  id="r-default"
                  checked={Boolean(field.value)}
                  onCheckedChange={(v) => field.onChange(v === true)}
                />
                <Label htmlFor="r-default">Use as my default resume for new applications</Label>
              </div>
            )}
          />
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting
                ? file
                  ? "Uploading…"
                  : "Saving…"
                : resume
                  ? "Save changes"
                  : "Add version"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
