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
import { createContact, updateContact } from "@/lib/actions/contacts";
import { CONTACT_ROLES, CONTACT_ROLE_LABELS, type ContactRole } from "@/lib/constants";
import { applyFieldErrors, errorOf } from "@/lib/form-utils";
import { contactSchema } from "@/lib/validations/contact";

export type ContactFormData = {
  id: string;
  name: string;
  company_id: string | null;
  role: ContactRole;
  email: string | null;
  phone: string | null;
  linkedin_url: string | null;
  notes: string | null;
  last_contacted_on: string | null;
};

export function ContactFormDialog({
  contact,
  defaultCompanyId,
  defaultRole,
  open,
  onOpenChange,
  onSaved,
}: {
  contact?: ContactFormData;
  defaultCompanyId?: string | null;
  defaultRole?: ContactRole;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSaved?: (row: { id: string; name: string }) => void | Promise<void>;
}) {
  const { companies } = useLookups();
  const form = useForm({
    resolver: zodResolver(contactSchema),
    values: {
      name: contact?.name ?? "",
      company_id: contact?.company_id ?? defaultCompanyId ?? "",
      role: contact?.role ?? defaultRole ?? "recruiter",
      email: contact?.email ?? "",
      phone: contact?.phone ?? "",
      linkedin_url: contact?.linkedin_url ?? "",
      notes: contact?.notes ?? "",
      last_contacted_on: contact?.last_contacted_on ?? "",
    },
  });
  const { errors, isSubmitting } = form.formState;
  const err = (n: string) => errorOf(errors, n);

  const onSubmit = form.handleSubmit(async (values) => {
    const res = contact
      ? await updateContact({ ...values, id: contact.id })
      : await createContact(values);
    if (!res.ok) {
      applyFieldErrors(form.setError, res.fieldErrors);
      toast.error(res.error);
      return;
    }
    await onSaved?.(res.data);
    toast.success(contact ? "Contact updated" : `Added ${res.data.name}`);
    onOpenChange(false);
    if (!contact) form.reset();
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{contact ? "Edit contact" : "New contact"}</DialogTitle>
          <DialogDescription>
            Recruiters, referrers, hiring managers and anyone else you talk to.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={onSubmit} className="grid gap-4 sm:grid-cols-2" noValidate>
          <Field id="c-name" label="Name" required error={err("name")} className="sm:col-span-2">
            <Input
              autoComplete="off"
              {...fieldAria("c-name", err("name"))}
              {...form.register("name")}
            />
          </Field>
          <Field id="c-company" label="Company" error={err("company_id")}>
            <Controller
              control={form.control}
              name="company_id"
              render={({ field }) => (
                <SelectField
                  id="c-company"
                  value={field.value as string}
                  onChange={field.onChange}
                  allowNone
                  options={companies.map((c) => ({ value: c.id, label: c.name }))}
                />
              )}
            />
          </Field>
          <Field id="c-role" label="Role" error={err("role")}>
            <Controller
              control={form.control}
              name="role"
              render={({ field }) => (
                <SelectField
                  id="c-role"
                  value={field.value}
                  onChange={field.onChange}
                  options={CONTACT_ROLES.map((r) => ({ value: r, label: CONTACT_ROLE_LABELS[r] }))}
                />
              )}
            />
          </Field>
          <Field id="c-email" label="Email" error={err("email")}>
            <Input
              type="email"
              autoComplete="off"
              {...fieldAria("c-email", err("email"))}
              {...form.register("email")}
            />
          </Field>
          <Field id="c-phone" label="Phone" error={err("phone")}>
            <Input
              type="tel"
              autoComplete="off"
              {...fieldAria("c-phone", err("phone"))}
              {...form.register("phone")}
            />
          </Field>
          <Field id="c-li" label="LinkedIn" error={err("linkedin_url")}>
            <Input
              type="url"
              inputMode="url"
              {...fieldAria("c-li", err("linkedin_url"))}
              {...form.register("linkedin_url")}
            />
          </Field>
          <Field id="c-last" label="Last contacted" error={err("last_contacted_on")}>
            <Input
              type="date"
              {...fieldAria("c-last", err("last_contacted_on"))}
              {...form.register("last_contacted_on")}
            />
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
              {isSubmitting ? "Saving…" : contact ? "Save changes" : "Add contact"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
