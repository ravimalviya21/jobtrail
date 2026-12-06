import type { Metadata } from "next";
import Link from "next/link";
import { AuthCard } from "@/components/auth/auth-card";
import { SignupForm } from "@/components/auth/signup-form";
import { isGoogleAuthEnabled } from "@/lib/auth-providers";

export const metadata: Metadata = { title: "Sign up" };

export default async function SignupPage() {
  const googleEnabled = await isGoogleAuthEnabled();
  return (
    <AuthCard
      title="Create your account"
      description="Track every application in one place."
      footer={
        <span>
          Already have an account?{" "}
          <Link href="/login" className="text-foreground underline underline-offset-4">
            Log in
          </Link>
        </span>
      }
    >
      <SignupForm googleEnabled={googleEnabled} />
    </AuthCard>
  );
}
