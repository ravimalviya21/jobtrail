import { Brand } from "@/components/brand";
import { MobileNav } from "@/components/app-shell/mobile-nav";
import { QuickAdd } from "@/components/app-shell/quick-add";
import { SidebarNav } from "@/components/app-shell/sidebar-nav";
import { UserMenu } from "@/components/app-shell/user-menu";
import { ThemeToggle } from "@/components/theme-toggle";
import { LookupsProvider } from "@/components/providers/lookups-provider";
import { requireUser } from "@/lib/auth";
import { getLookups } from "@/lib/queries/lookups";
import { createClient } from "@/lib/supabase/server";

export default async function AppLayout({ children }: LayoutProps<"/app">) {
  const user = await requireUser();
  const supabase = await createClient();
  const lookups = await getLookups(supabase);
  const name = (user.user_metadata?.full_name as string | undefined) ?? "";
  const badges = { followups: 0 };

  return (
    <LookupsProvider value={lookups}>
      <div className="flex min-h-svh">
        <aside className="sticky top-0 hidden h-svh w-60 shrink-0 flex-col gap-6 border-r bg-sidebar p-4 md:flex">
          <Brand href="/app" />
          <SidebarNav badges={badges} />
        </aside>
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-30 flex h-14 items-center gap-2 border-b bg-background/95 px-4 backdrop-blur supports-[backdrop-filter]:bg-background/70">
            <MobileNav badges={badges} />
            <div className="flex-1" />
            <QuickAdd />
            <ThemeToggle />
            <UserMenu name={name} email={user.email ?? ""} />
          </header>
          <main id="main" className="flex-1 p-4 md:p-6">
            {children}
          </main>
        </div>
      </div>
    </LookupsProvider>
  );
}
