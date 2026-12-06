import Link from "next/link";
import { BarChart3, FileText, KanbanSquare } from "lucide-react";
import { Brand } from "@/components/brand";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";

const features = [
  {
    icon: KanbanSquare,
    title: "One pipeline for every application",
    body: "Drag roles from wishlist to offer on a Kanban board, log each interview round and get nudged when it's time to follow up.",
  },
  {
    icon: FileText,
    title: "Know which resume went where",
    body: "Keep every resume version, see which company got which one, and compare response rates across versions.",
  },
  {
    icon: BarChart3,
    title: "See what's working",
    body: "A funnel built from your real status history, with response rates by resume, industry, source and work mode.",
  },
];

export default async function LandingPage({ searchParams }: PageProps<"/">) {
  const { deleted } = await searchParams;
  return (
    <div className="flex min-h-svh flex-col">
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between p-4">
        <Brand />
        <nav className="flex items-center gap-2">
          <ThemeToggle />
          <Button variant="ghost" asChild>
            <Link href="/login">Log in</Link>
          </Button>
          <Button asChild>
            <Link href="/signup">Sign up</Link>
          </Button>
        </nav>
      </header>
      {deleted === "1" ? (
        <p role="status" className="bg-muted px-4 py-2 text-center text-sm">
          Your account and all of its data have been deleted.
        </p>
      ) : null}
      <main className="flex-1">
        <section className="mx-auto max-w-3xl px-4 pt-20 pb-16 text-center">
          <h1 className="text-4xl font-bold tracking-tight text-balance sm:text-5xl">
            Run your job search like a pipeline, not a spreadsheet.
          </h1>
          <p className="mx-auto mt-5 max-w-xl text-lg text-pretty text-muted-foreground">
            JobTrail keeps your target companies, applications, interviews, resumes and referrals in
            one place, and shows you what’s actually getting responses.
          </p>
          <div className="mt-8 flex justify-center gap-3">
            <Button size="lg" asChild>
              <Link href="/signup">Get started free</Link>
            </Button>
            <Button size="lg" variant="outline" asChild>
              <Link href="/login">Log in</Link>
            </Button>
          </div>
        </section>
        <section
          aria-label="Features"
          className="mx-auto grid max-w-6xl gap-6 px-4 pb-24 md:grid-cols-3"
        >
          {features.map(({ icon: Icon, title, body }) => (
            <div key={title} className="rounded-xl border bg-card p-6">
              <Icon className="size-6 text-primary" aria-hidden />
              <h2 className="mt-4 font-semibold">{title}</h2>
              <p className="mt-2 text-sm text-muted-foreground">{body}</p>
            </div>
          ))}
        </section>
      </main>
      <footer className="border-t py-6 text-center text-sm text-muted-foreground">
        JobTrail. Your data stays yours.
      </footer>
    </div>
  );
}
