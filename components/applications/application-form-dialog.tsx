"use client";

import Link from "next/link";
import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ExternalLink } from "lucide-react";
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
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Field, fieldAria } from "@/components/form/field";
import { SelectField } from "@/components/form/select-field";
import { CompanyCombobox } from "@/components/applications/company-combobox";
import { useLookups } from "@/components/providers/lookups-provider";
import { createApplication, updateApplication } from "@/lib/actions/applications";
import {
  APPLICATION_STATUSES,
  CURRENCIES,
  JOB_SOURCES,
  JOB_SOURCE_LABELS,
  STATUS_LABELS,
  WORK_MODES,
  WORK_MODE_LABELS,
  type ApplicationStatus,
} from "@/lib/constants";
import type { Tables } from "@/lib/database.types";
import { applyFieldErrors, errorOf } from "@/lib/form-utils";
import { applicationSchema } from "@/lib/validations/application";

type Application = Tables<"applications">;

export function ApplicationFormDialog({
  application,
  defaultCompanyId,
  defaultStatus,
  open,
  onOpenChange,
  onSaved,
}: {
  application?: Application;
  defaultCompanyId?: string;
  defaultStatus?: ApplicationStatus;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSaved?: (id: string) => void;
}) {
  const { resumes, locations } = useLookups();
  const defaultResume = resumes.find((r) => r.is_default)?.id ?? "";
  const form = useForm({
    resolver: zodResolver(applicationSchema),
    values: {
      company_id: application?.company_id ?? defaultCompanyId ?? "",
      new_company_name: "",
      role_title: application?.role_title ?? "",
      job_url: application?.job_url ?? "",
      job_source: application?.job_source ?? "",
      location: application?.location ?? "",
      work_mode: application?.work_mode ?? "",
      salary_min: application?.salary_min?.toString() ?? "",
      salary_max: application?.salary_max?.toString() ?? "",
      currency: (application?.currency ?? "INR") as (typeof CURRENCIES)[number],
      job_description: application?.job_description ?? "",
      status: application?.status ?? defaultStatus ?? "wishlist",
      applied_on: application?.applied_on ?? "",
      next_followup_on: application?.next_followup_on ?? "",
      resume_version_id: application ? (application.resume_version_id ?? "") : defaultResume,
      notes: application?.notes ?? "",
    },
  });
  const { errors, isSubmitting } = form.formState;
  const err = (n: string) => errorOf(errors, n);
  const resumeId = useWatch({ control: form.control, name: "resume_version_id" }) as string;
  const status = useWatch({ control: form.control, name: "status" }) as ApplicationStatus;
  const newCompanyName = useWatch({ control: form.control, name: "new_company_name" }) as string;

  const onSubmit = form.handleSubmit(async (values) => {
    // Default the applied-on date when moving past wishlist.
    if (status !== "wishlist" && !values.applied_on) {
      values.applied_on = new Date().toLocaleDateString("en-CA");
    }
    const res = application
      ? await updateApplication({ ...values, id: application.id })
      : await createApplication(values);
    if (!res.ok) {
      applyFieldErrors(form.setError, res.fieldErrors);
      toast.error(res.error);
      return;
    }
    toast.success(application ? "Application updated" : "Application added");
    onSaved?.(res.data.id);
    onOpenChange(false);
    if (!application) form.reset();
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{application ? "Edit application" : "Log an application"}</DialogTitle>
          <DialogDescription>One role at one company.</DialogDescription>
        </DialogHeader>
        <form onSubmit={onSubmit} className="grid gap-4 sm:grid-cols-2" noValidate>
          <Field
            id="a-company"
            label="Company"
            required
            error={err("company_id") ?? err("new_company_name")}
          >
            <Controller
              control={form.control}
              name="company_id"
              render={({ field }) => (
                <CompanyCombobox
                  id="a-company"
                  invalid={Boolean(err("company_id"))}
                  value={{
                    company_id: (field.value as string) ?? "",
                    new_company_name: newCompanyName ?? "",
                  }}
                  onChange={(v) => {
                    field.onChange(v.company_id);
                    form.setValue("new_company_name", v.new_company_name);
                  }}
                />
              )}
            />
          </Field>
          <Field id="a-role" label="Role" required error={err("role_title")}>
            <Input {...fieldAria("a-role", err("role_title"))} {...form.register("role_title")} />
          </Field>
          <Field id="a-status" label="Status" error={err("status")}>
            <Controller
              control={form.control}
              name="status"
              render={({ field }) => (
                <SelectField
                  id="a-status"
                  value={field.value as string}
                  onChange={field.onChange}
                  options={APPLICATION_STATUSES.map((s) => ({ value: s, label: STATUS_LABELS[s] }))}
                />
              )}
            />
          </Field>
          <Field id="a-applied" label="Applied on" error={err("applied_on")}>
            <Input
              type="date"
              {...fieldAria("a-applied", err("applied_on"))}
              {...form.register("applied_on")}
            />
          </Field>
          <Field
            id="a-resume"
            label="Resume version"
            error={err("resume_version_id")}
            description={
              resumeId ? (
                <Link
                  href={`/app/resumes/${resumeId}`}
                  target="_blank"
                  className="inline-flex items-center gap-1 underline underline-offset-2"
                >
                  Preview resume <ExternalLink className="size-3" aria-hidden />
                </Link>
              ) : resumes.length === 0 ? (
                <Link href="/app/resumes" className="underline underline-offset-2">
                  Add a resume first
                </Link>
              ) : undefined
            }
          >
            <Controller
              control={form.control}
              name="resume_version_id"
              render={({ field }) => (
                <SelectField
                  id="a-resume"
                  value={field.value as string}
                  onChange={field.onChange}
                  allowNone
                  noneLabel="No resume"
                  options={resumes.map((r) => ({
                    value: r.id,
                    label: r.is_default ? `${r.name} (default)` : r.name,
                  }))}
                />
              )}
            />
          </Field>
          <Field id="a-followup" label="Next follow-up" error={err("next_followup_on")}>
            <Input
              type="date"
              {...fieldAria("a-followup", err("next_followup_on"))}
              {...form.register("next_followup_on")}
            />
          </Field>
          <Field id="a-source" label="Source" error={err("job_source")}>
            <Controller
              control={form.control}
              name="job_source"
              render={({ field }) => (
                <SelectField
                  id="a-source"
                  value={field.value as string}
                  onChange={field.onChange}
                  allowNone
                  noneLabel="Unknown"
                  options={JOB_SOURCES.map((s) => ({ value: s, label: JOB_SOURCE_LABELS[s] }))}
                />
              )}
            />
          </Field>
          <Field id="a-url" label="Job URL" error={err("job_url")}>
            <Input
              type="url"
              inputMode="url"
              placeholder="https://"
              {...fieldAria("a-url", err("job_url"))}
              {...form.register("job_url")}
            />
          </Field>
          <Field id="a-location" label="Location" error={err("location")}>
            <Input
              list="app-location-suggestions"
              {...fieldAria("a-location", err("location"))}
              {...form.register("location")}
            />
            <datalist id="app-location-suggestions">
              {locations.map((l) => (
                <option key={l} value={l} />
              ))}
            </datalist>
          </Field>
          <Field id="a-mode" label="Work mode" error={err("work_mode")}>
            <Controller
              control={form.control}
              name="work_mode"
              render={({ field }) => (
                <SelectField
                  id="a-mode"
                  value={field.value as string}
                  onChange={field.onChange}
                  allowNone
                  noneLabel="Unknown"
                  options={WORK_MODES.map((m) => ({ value: m, label: WORK_MODE_LABELS[m] }))}
                />
              )}
            />
          </Field>
          <div className="grid grid-cols-[1fr_1fr_6rem] gap-2 sm:col-span-2">
            <Field id="a-min" label="Salary min" error={err("salary_min")}>
              <Input
                inputMode="numeric"
                {...fieldAria("a-min", err("salary_min"))}
                {...form.register("salary_min")}
              />
            </Field>
            <Field id="a-max" label="Salary max" error={err("salary_max")}>
              <Input
                inputMode="numeric"
                {...fieldAria("a-max", err("salary_max"))}
                {...form.register("salary_max")}
              />
            </Field>
            <Field id="a-currency" label="Currency" error={err("currency")}>
              <Controller
                control={form.control}
                name="currency"
                render={({ field }) => (
                  <SelectField
                    id="a-currency"
                    value={field.value as string}
                    onChange={field.onChange}
                    options={CURRENCIES.map((c) => ({ value: c, label: c }))}
                  />
                )}
              />
            </Field>
          </div>
          <Field
            id="a-jd"
            label="Job description"
            description="Paste the JD; it powers the AI match."
            error={err("job_description")}
            className="sm:col-span-2"
          >
            <Textarea
              rows={5}
              {...fieldAria("a-jd", err("job_description"))}
              {...form.register("job_description")}
            />
          </Field>
          <Field id="a-notes" label="Notes" error={err("notes")} className="sm:col-span-2">
            <Textarea
              rows={2}
              {...fieldAria("a-notes", err("notes"))}
              {...form.register("notes")}
            />
          </Field>
          <DialogFooter className="sm:col-span-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? "Saving…" : application ? "Save changes" : "Add application"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
