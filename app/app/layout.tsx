import { Brand } from "@/components/brand";
import { GlobalSearch } from "@/components/app-shell/global-search";
import { MobileNav } from "@/components/app-shell/mobile-nav";
import { QuickAdd } from "@/components/app-shell/quick-add";
import { SidebarNav } from "@/components/app-shell/sidebar-nav";
import { TimezoneSync } from "@/components/app-shell/timezone-sync";
import { UserMenu } from "@/components/app-shell/user-menu";
import { ThemeToggle } from "@/components/theme-toggle";
import { RemindersPopover } from "@/components/followups/reminders-popover";
import { LookupsProvider } from "@/components/providers/lookups-provider";
import { requireUser } from "@/lib/auth";
import { getFollowups } from "@/lib/queries/dashboard";
import { getLookups } from "@/lib/queries/lookups";
import { getProfile } from "@/lib/queries/profile";
import { createClient } from "@/lib/supabase/server";
import { isAiConfigured } from "@/lib/env.server";
import { TZ_COOKIE, getUserTimeZone } from "@/lib/timezone";
import { cookies } from "next/headers";

export default async function AppLayout({ children }: LayoutProps<"/app">) {
  const user = await requireUser();
  const supabase = await createClient();
  const timeZone = await getUserTimeZone();
  const tzCookie = (await cookies()).get(TZ_COOKIE)?.value ?? null;
  const [lookups, followups] = await Promise.all([
    getLookups(supabase),
    getFollowups(supabase, timeZone),
  ]);
  const profile = await getProfile();
  const name = profile?.full_name || ((user.user_metadata?.full_name as string | undefined) ?? "");
  const badges = { followups: followups.length };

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
            <div className="flex flex-1 justify-start md:justify-start">
              <GlobalSearch />
            </div>
            <QuickAdd aiEnabled={isAiConfigured()} />
            <RemindersPopover items={followups} />
            <ThemeToggle />
            <UserMenu name={name} email={user.email ?? ""} />
          </header>
          <TimezoneSync current={tzCookie} />
          <main id="main" className="flex-1 p-4 md:p-6">
            {children}
          </main>
        </div>
      </div>
    </LookupsProvider>
  );
}
