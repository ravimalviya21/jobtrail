import Link from "next/link";
import { Button } from "@/components/ui/button";

export default async function AuthErrorPage({ searchParams }: PageProps<"/auth/auth-error">) {
  const { message } = await searchParams;
  return (
    <main className="flex min-h-svh flex-col items-center justify-center gap-4 p-6 text-center">
      <h1 className="text-2xl font-semibold">Something went wrong signing you in</h1>
      <p className="max-w-md text-muted-foreground">
        {typeof message === "string" ? message : "The link is invalid or has expired."}
      </p>
      <Button asChild>
        <Link href="/login">Back to log in</Link>
      </Button>
    </main>
  );
}
