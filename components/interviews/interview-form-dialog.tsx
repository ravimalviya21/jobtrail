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
import { createInterview, updateInterview } from "@/lib/actions/interviews";
import {
  INTERVIEW_MODES,
  INTERVIEW_MODE_LABELS,
  INTERVIEW_OUTCOMES,
  OUTCOME_LABELS,
  ROUND_TYPES,
  ROUND_TYPE_LABELS,
} from "@/lib/constants";
import type { Tables } from "@/lib/database.types";
import { applyFieldErrors, errorOf, fromDateTimeLocal, toDateTimeLocal } from "@/lib/form-utils";
import { interviewFormSchema } from "@/lib/validations/interview";

type Round = Pick<
  Tables<"interview_rounds">,
  | "id"
  | "application_id"
  | "round_number"
  | "round_type"
  | "scheduled_at"
  | "duration_mins"
  | "mode"
  | "meeting_link"
  | "interviewer_names"
  | "outcome"
  | "feedback"
  | "notes"
>;

export type ApplicationOption = { id: string; label: string };

export function InterviewFormDialog({
  interview,
  applicationId,
  applications,
  nextRoundNumber = 1,
  open,
  onOpenChange,
}: {
  interview?: Round;
  /** Fixed application (detail page). Otherwise pick from `applications`. */
  applicationId?: string;
  applications?: ApplicationOption[];
  nextRoundNumber?: number;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const form = useForm({
    resolver: zodResolver(interviewFormSchema),
    values: {
      application_id: interview?.application_id ?? applicationId ?? "",
      round_number: interview?.round_number ?? nextRoundNumber,
      round_type: interview?.round_type ?? "technical",
      scheduled_at: toDateTimeLocal(interview?.scheduled_at),
      duration_mins: interview?.duration_mins ?? 60,
      mode: interview?.mode ?? "video",
      meeting_link: interview?.meeting_link ?? "",
      interviewer_names: interview?.interviewer_names ?? "",
      outcome: interview?.outcome ?? "pending",
      feedback: interview?.feedback ?? "",
      notes: interview?.notes ?? "",
    },
  });
  const { errors, isSubmitting } = form.formState;
  const err = (n: string) => errorOf(errors, n);

  const onSubmit = form.handleSubmit(async (values) => {
    const payload = {
      ...values,
      scheduled_at: fromDateTimeLocal(values.scheduled_at),
    };
    const res = interview
      ? await updateInterview({ ...payload, id: interview.id })
      : await createInterview(payload);
    if (!res.ok) {
      applyFieldErrors(form.setError, res.fieldErrors);
      toast.error(res.error);
      return;
    }
    toast.success(interview ? "Interview round updated" : "Interview round added");
    onOpenChange(false);
    if (!interview) form.reset();
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{interview ? "Edit interview round" : "Add interview round"}</DialogTitle>
          <DialogDescription>Times are entered in your local timezone.</DialogDescription>
        </DialogHeader>
        <form onSubmit={onSubmit} className="grid gap-4 sm:grid-cols-2" noValidate>
          {!applicationId && !interview ? (
            <Field
              id="i-app"
              label="Application"
              required
              error={err("application_id")}
              className="sm:col-span-2"
            >
              <Controller
                control={form.control}
                name="application_id"
                render={({ field }) => (
                  <SelectField
                    id="i-app"
                    value={field.value as string}
                    onChange={field.onChange}
                    placeholder="Choose an application…"
                    invalid={Boolean(err("application_id"))}
                    options={(applications ?? []).map((a) => ({ value: a.id, label: a.label }))}
                  />
                )}
              />
            </Field>
          ) : null}
          <Field id="i-type" label="Round type" error={err("round_type")}>
            <Controller
              control={form.control}
              name="round_type"
              render={({ field }) => (
                <SelectField
                  id="i-type"
                  value={field.value}
                  onChange={field.onChange}
                  options={ROUND_TYPES.map((t) => ({ value: t, label: ROUND_TYPE_LABELS[t] }))}
                />
              )}
            />
          </Field>
          <Field id="i-num" label="Round #" error={err("round_number")}>
            <Input
              type="number"
              min={1}
              max={50}
              {...fieldAria("i-num", err("round_number"))}
              {...form.register("round_number")}
            />
          </Field>
          <Field
            id="i-when"
            label="Date & time"
            error={err("scheduled_at")}
            description="Leave empty if not scheduled yet."
          >
            <Input
              type="datetime-local"
              {...fieldAria("i-when", err("scheduled_at"))}
              {...form.register("scheduled_at")}
            />
          </Field>
          <Field id="i-dur" label="Duration (minutes)" error={err("duration_mins")}>
            <Input
              type="number"
              min={5}
              max={1440}
              step={5}
              {...fieldAria("i-dur", err("duration_mins"))}
              {...form.register("duration_mins")}
            />
          </Field>
          <Field id="i-mode" label="Mode" error={err("mode")}>
            <Controller
              control={form.control}
              name="mode"
              render={({ field }) => (
                <SelectField
                  id="i-mode"
                  value={field.value as string}
                  onChange={field.onChange}
                  allowNone
                  options={INTERVIEW_MODES.map((m) => ({
                    value: m,
                    label: INTERVIEW_MODE_LABELS[m],
                  }))}
                />
              )}
            />
          </Field>
          <Field id="i-outcome" label="Outcome" error={err("outcome")}>
            <Controller
              control={form.control}
              name="outcome"
              render={({ field }) => (
                <SelectField
                  id="i-outcome"
                  value={field.value}
                  onChange={field.onChange}
                  options={INTERVIEW_OUTCOMES.map((o) => ({ value: o, label: OUTCOME_LABELS[o] }))}
                />
              )}
            />
          </Field>
          <Field
            id="i-link"
            label="Meeting link"
            error={err("meeting_link")}
            className="sm:col-span-2"
          >
            <Input
              type="url"
              inputMode="url"
              {...fieldAria("i-link", err("meeting_link"))}
              {...form.register("meeting_link")}
            />
          </Field>
          <Field
            id="i-who"
            label="Interviewers"
            error={err("interviewer_names")}
            className="sm:col-span-2"
          >
            <Input
              placeholder="e.g. Priya (EM), Arjun (Staff Eng)"
              {...fieldAria("i-who", err("interviewer_names"))}
              {...form.register("interviewer_names")}
            />
          </Field>
          <Field id="i-notes" label="Prep notes" error={err("notes")} className="sm:col-span-2">
            <Textarea
              rows={3}
              {...fieldAria("i-notes", err("notes"))}
              {...form.register("notes")}
            />
          </Field>
          <Field
            id="i-feedback"
            label="Feedback / how it went"
            error={err("feedback")}
            className="sm:col-span-2"
          >
            <Textarea
              rows={3}
              {...fieldAria("i-feedback", err("feedback"))}
              {...form.register("feedback")}
            />
          </Field>
          <DialogFooter className="sm:col-span-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? "Saving…" : interview ? "Save changes" : "Add round"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
