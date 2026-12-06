"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field, fieldAria } from "@/components/form/field";
import { updateProfile } from "@/lib/actions/settings";
import { applyFieldErrors, errorOf } from "@/lib/form-utils";
import { profileSchema } from "@/lib/validations/settings";

export function ProfileForm({
  fullName,
  followupDays,
}: {
  fullName: string;
  followupDays: number;
}) {
  const form = useForm({
    resolver: zodResolver(profileSchema),
    defaultValues: { full_name: fullName, followup_days: followupDays },
  });
  const { errors, isSubmitting, isDirty } = form.formState;
  const err = (n: string) => errorOf(errors, n);

  const onSubmit = form.handleSubmit(async (values) => {
    const res = await updateProfile(values);
    if (!res.ok) {
      applyFieldErrors(form.setError, res.fieldErrors);
      toast.error(res.error);
      return;
    }
    toast.success("Settings saved");
    form.reset(values);
  });

  return (
    <form onSubmit={onSubmit} className="grid max-w-md gap-4" noValidate>
      <Field id="s-name" label="Display name" error={err("full_name")}>
        <Input
          autoComplete="name"
          {...fieldAria("s-name", err("full_name"))}
          {...form.register("full_name")}
        />
      </Field>
      <Field
        id="s-days"
        label="Follow-up reminder after (days)"
        error={err("followup_days")}
        description="Applied or interviewing applications with no activity for this long show up in Needs follow-up."
      >
        <Input
          type="number"
          min={1}
          max={90}
          className="w-28"
          {...fieldAria("s-days", err("followup_days"))}
          {...form.register("followup_days")}
        />
      </Field>
      <div>
        <Button type="submit" disabled={isSubmitting || !isDirty}>
          {isSubmitting ? "Saving…" : "Save"}
        </Button>
      </div>
    </form>
  );
}
