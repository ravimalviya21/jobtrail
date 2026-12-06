"use client";

import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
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
import { useLookups } from "@/components/providers/lookups-provider";
import { createCompany, updateCompany } from "@/lib/actions/companies";
import {
  COMPANY_PRIORITIES,
  COMPANY_SIZES,
  COMPANY_SIZE_LABELS,
  INDUSTRY_SUGGESTIONS,
  PRIORITY_LABELS,
} from "@/lib/constants";
import type { Tables } from "@/lib/database.types";
import { applyFieldErrors, errorOf, joinList } from "@/lib/form-utils";
import { companySchema } from "@/lib/validations/company";

type Company = Tables<"companies">;

export function CompanyFormDialog({
  company,
  open,
  onOpenChange,
  onSaved,
}: {
  company?: Company;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSaved?: (row: { id: string; name: string }) => void;
}) {
  const lookups = useLookups();
  const form = useForm({
    resolver: zodResolver(companySchema),
    values: {
      name: company?.name ?? "",
      website: company?.website ?? "",
      domain_industry: company?.domain_industry ?? "",
      size: company?.size ?? "",
      locations: joinList(company?.locations),
      hq_location: company?.hq_location ?? "",
      priority: company?.priority ?? "medium",
      tags: joinList(company?.tags),
      notes: company?.notes ?? "",
      linkedin_url: company?.linkedin_url ?? "",
    },
    resetOptions: { keepDirtyValues: false },
  });
  const { errors, isSubmitting } = form.formState;
  const err = (n: string) => errorOf(errors, n);
  const industries = Array.from(new Set([...lookups.domains, ...INDUSTRY_SUGGESTIONS]));

  const onSubmit = form.handleSubmit(async (values) => {
    const res = company
      ? await updateCompany({ ...values, id: company.id })
      : await createCompany(values);
    if (!res.ok) {
      applyFieldErrors(form.setError, res.fieldErrors);
      toast.error(res.error);
      return;
    }
    toast.success(company ? "Company updated" : `Added ${res.data.name}`);
    onSaved?.(res.data);
    onOpenChange(false);
    if (!company) form.reset();
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{company ? "Edit company" : "Add company"}</DialogTitle>
          <DialogDescription>A company you’re targeting or applying to.</DialogDescription>
        </DialogHeader>
        <form onSubmit={onSubmit} className="grid gap-4 sm:grid-cols-2" noValidate>
          <Field id="c-name" label="Name" required error={err("name")} className="sm:col-span-2">
            <Input {...fieldAria("c-name", err("name"))} {...form.register("name")} autoFocus />
          </Field>
          <Field id="c-domain" label="Industry / domain" error={err("domain_industry")}>
            <Input
              list="industry-suggestions"
              {...fieldAria("c-domain", err("domain_industry"))}
              {...form.register("domain_industry")}
            />
            <datalist id="industry-suggestions">
              {industries.map((d) => (
                <option key={d} value={d} />
              ))}
            </datalist>
          </Field>
          <Field id="c-priority" label="Priority" error={err("priority")}>
            <Controller
              control={form.control}
              name="priority"
              render={({ field }) => (
                <SelectField
                  id="c-priority"
                  value={field.value as string}
                  onChange={field.onChange}
                  options={COMPANY_PRIORITIES.map((p) => ({ value: p, label: PRIORITY_LABELS[p] }))}
                />
              )}
            />
          </Field>
          <Field id="c-size" label="Size" error={err("size")}>
            <Controller
              control={form.control}
              name="size"
              render={({ field }) => (
                <SelectField
                  id="c-size"
                  value={field.value as string}
                  onChange={field.onChange}
                  allowNone
                  noneLabel="Unknown"
                  options={COMPANY_SIZES.map((s) => ({ value: s, label: COMPANY_SIZE_LABELS[s] }))}
                />
              )}
            />
          </Field>
          <Field id="c-hq" label="HQ location" error={err("hq_location")}>
            <Input {...fieldAria("c-hq", err("hq_location"))} {...form.register("hq_location")} />
          </Field>
          <Field
            id="c-locations"
            label="Locations"
            description="Comma-separated, e.g. Bengaluru, Remote"
            error={err("locations")}
            className="sm:col-span-2"
          >
            <Input
              list="location-suggestions"
              {...fieldAria("c-locations", err("locations"))}
              {...form.register("locations")}
            />
            <datalist id="location-suggestions">
              {lookups.locations.map((l) => (
                <option key={l} value={l} />
              ))}
            </datalist>
          </Field>
          <Field id="c-website" label="Website" error={err("website")}>
            <Input
              type="url"
              inputMode="url"
              placeholder="https://"
              {...fieldAria("c-website", err("website"))}
              {...form.register("website")}
            />
          </Field>
          <Field id="c-linkedin" label="LinkedIn" error={err("linkedin_url")}>
            <Input
              type="url"
              inputMode="url"
              placeholder="https://linkedin.com/company/…"
              {...fieldAria("c-linkedin", err("linkedin_url"))}
              {...form.register("linkedin_url")}
            />
          </Field>
          <Field
            id="c-tags"
            label="Tags"
            description="Comma-separated"
            error={err("tags")}
            className="sm:col-span-2"
          >
            <Input {...fieldAria("c-tags", err("tags"))} {...form.register("tags")} />
          </Field>
          <Field id="c-notes" label="Notes" error={err("notes")} className="sm:col-span-2">
            <Textarea
              rows={3}
              {...fieldAria("c-notes", err("notes"))}
              {...form.register("notes")}
            />
          </Field>
          <DialogFooter className="sm:col-span-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? "Saving…" : company ? "Save changes" : "Add company"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
