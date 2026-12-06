import type { Metadata } from "next";
import Link from "next/link";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { DeleteAccount } from "@/components/settings/delete-account";
import { ProfileForm } from "@/components/settings/profile-form";
import {
  ClearSampleDataButton,
  LoadSampleDataButton,
} from "@/components/settings/sample-data-buttons";
import { PageHeader } from "@/components/shared/page-header";
import { requireUser } from "@/lib/auth";
import { getOnboardingState, getProfile } from "@/lib/queries/profile";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage() {
  const [user, profile, state] = await Promise.all([
    requireUser(),
    getProfile(),
    getOnboardingState(),
  ]);

  return (
    <>
      <PageHeader title="Settings" description={`Signed in as ${user.email}`} />
      <div className="grid max-w-3xl gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Profile & reminders</CardTitle>
          </CardHeader>
          <CardContent>
            <ProfileForm
              fullName={
                profile?.full_name ?? (user.user_metadata?.full_name as string | undefined) ?? ""
              }
              followupDays={profile?.followup_days ?? 7}
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Sample data</CardTitle>
            <CardDescription>
              Eight demo companies and applications (with history, interviews, two resumes and
              contacts) to explore the app. Loading again replaces the previous sample.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            <LoadSampleDataButton />
            {state.hasSample ? <ClearSampleDataButton /> : null}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Your data</CardTitle>
            <CardDescription>
              Download everything as CSV, or import from a spreadsheet on the{" "}
              <Link href="/app/import" className="underline">
                Import & export
              </Link>{" "}
              page.
            </CardDescription>
          </CardHeader>
        </Card>

        <Card className="border-destructive/40">
          <CardHeader>
            <CardTitle>Delete account</CardTitle>
            <CardDescription>
              Permanently removes your account, all your data and uploaded files.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <DeleteAccount />
          </CardContent>
        </Card>
      </div>
    </>
  );
}
