import type { Metadata } from "next";
import Link from "next/link";
import { AuthCard } from "@/components/auth/auth-card";
import { LoginForm } from "@/components/auth/login-form";
import { isGoogleAuthEnabled } from "@/lib/auth-providers";

export const metadata: Metadata = { title: "Log in" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const [{ next }, googleEnabled] = await Promise.all([searchParams, isGoogleAuthEnabled()]);
  return (
    <AuthCard
      title="Welcome back"
      description="Log in to your job search."
      footer={
        <span>
          New here?{" "}
          <Link href="/signup" className="text-foreground underline underline-offset-4">
            Create an account
          </Link>
        </span>
      }
    >
      <LoginForm next={typeof next === "string" ? next : undefined} googleEnabled={googleEnabled} />
    </AuthCard>
  );
}
