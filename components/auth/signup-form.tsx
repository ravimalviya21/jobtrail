"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { MailCheck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field, fieldAria } from "@/components/form/field";
import { GoogleButton } from "@/components/auth/google-button";
import { signUp } from "@/lib/actions/auth";
import { signUpSchema } from "@/lib/validations/auth";

export function SignupForm({ googleEnabled }: { googleEnabled: boolean }) {
  const router = useRouter();
  const [sentTo, setSentTo] = useState<string | null>(null);
  const form = useForm({
    resolver: zodResolver(signUpSchema),
    defaultValues: { fullName: "", email: "", password: "", confirmPassword: "" },
  });
  const { errors, isSubmitting } = form.formState;

  const onSubmit = form.handleSubmit(async (values) => {
    const res = await signUp(values);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    if (res.data.needsConfirmation) {
      setSentTo(values.email);
    } else {
      router.replace("/app");
      router.refresh();
    }
  });

  if (sentTo) {
    return (
      <div role="status" className="grid justify-items-center gap-3 text-center">
        <MailCheck className="size-10 text-primary" aria-hidden />
        <h2 className="text-lg font-semibold">Check your email</h2>
        <p className="text-sm text-muted-foreground">
          We sent a confirmation link to <strong>{sentTo}</strong>. Click it to activate your
          account.
        </p>
      </div>
    );
  }

  return (
    <div className="grid gap-4">
      {googleEnabled ? (
        <>
          <GoogleButton />
          <div className="flex items-center gap-3 text-xs text-muted-foreground uppercase">
            <span className="h-px flex-1 bg-border" /> or <span className="h-px flex-1 bg-border" />
          </div>
        </>
      ) : null}
      <form onSubmit={onSubmit} className="grid gap-4" noValidate>
        <Field id="fullName" label="Name" error={errors.fullName?.message}>
          <Input
            autoComplete="name"
            {...fieldAria("fullName", errors.fullName?.message)}
            {...form.register("fullName")}
          />
        </Field>
        <Field id="email" label="Email" error={errors.email?.message}>
          <Input
            type="email"
            autoComplete="email"
            {...fieldAria("email", errors.email?.message)}
            {...form.register("email")}
          />
        </Field>
        <Field
          id="password"
          label="Password"
          error={errors.password?.message}
          description="At least 8 characters."
        >
          <Input
            type="password"
            autoComplete="new-password"
            {...fieldAria("password", errors.password?.message)}
            {...form.register("password")}
          />
        </Field>
        <Field
          id="confirmPassword"
          label="Confirm password"
          error={errors.confirmPassword?.message}
        >
          <Input
            type="password"
            autoComplete="new-password"
            {...fieldAria("confirmPassword", errors.confirmPassword?.message)}
            {...form.register("confirmPassword")}
          />
        </Field>
        <Button type="submit" disabled={isSubmitting} className="w-full">
          {isSubmitting ? "Creating account…" : "Create account"}
        </Button>
      </form>
    </div>
  );
}
