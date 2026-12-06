"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Building2, ListChecks, Loader2, Search, User } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { StatusBadge } from "@/components/shared/status-badge";
import { globalSearch, type SearchResults } from "@/lib/actions/search";
import { CONTACT_ROLE_LABELS } from "@/lib/constants";

/** Top-bar search (⌘K / Ctrl+K) across companies, roles and contacts. */
export function GlobalSearch() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [results, setResults] = useState<SearchResults | null>(null);
  const [loading, setLoading] = useState(false);
  const seq = useRef(0);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((o) => !o);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const onChange = (value: string) => {
    setQ(value);
    const term = value.trim();
    const id = ++seq.current;
    if (!term) {
      setResults(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    setTimeout(async () => {
      if (id !== seq.current) return; // a newer keystroke superseded this one
      const res = await globalSearch({ q: term });
      if (id !== seq.current) return;
      setLoading(false);
      setResults(res.ok ? res.data : null);
    }, 200);
  };

  const go = (href: string) => {
    setOpen(false);
    router.push(href);
  };
  const total = results
    ? results.companies.length + results.applications.length + results.contacts.length
    : 0;

  return (
    <>
      <Button
        variant="outline"
        size="sm"
        className="w-9 justify-start gap-2 px-2 text-muted-foreground sm:w-64"
        onClick={() => setOpen(true)}
        aria-label="Search companies, roles and contacts"
      >
        <Search className="size-4" aria-hidden />
        <span className="hidden flex-1 text-left sm:inline">Search…</span>
        <kbd className="pointer-events-none hidden rounded border bg-muted px-1.5 font-mono text-[10px] sm:inline">
          ⌘K
        </kbd>
      </Button>
      <CommandDialog
        open={open}
        onOpenChange={(o) => {
          setOpen(o);
          if (!o) {
            setQ("");
            setResults(null);
          }
        }}
        title="Search"
        description="Search companies, roles and contacts"
      >
        <Command shouldFilter={false}>
          <CommandInput
            placeholder="Search companies, roles, contacts…"
            value={q}
            onValueChange={onChange}
          />
          <CommandList>
            {loading ? (
              <div className="flex items-center justify-center gap-2 py-6 text-sm text-muted-foreground">
                <Loader2 className="size-4 animate-spin" aria-hidden /> Searching…
              </div>
            ) : q.trim() && results && total === 0 ? (
              <CommandEmpty>No matches for “{q.trim()}”.</CommandEmpty>
            ) : !q.trim() ? (
              <p className="py-6 text-center text-sm text-muted-foreground">Type to search.</p>
            ) : null}
            {!loading && results?.applications.length ? (
              <CommandGroup heading="Applications">
                {results.applications.map((a) => (
                  <CommandItem
                    key={a.id}
                    value={`app-${a.id}`}
                    onSelect={() => go(`/app/applications/${a.id}`)}
                  >
                    <ListChecks className="size-4" aria-hidden />
                    <span className="truncate">
                      {a.role_title} <span className="text-muted-foreground">· {a.company}</span>
                    </span>
                    <StatusBadge status={a.status} className="ml-auto" />
                  </CommandItem>
                ))}
              </CommandGroup>
            ) : null}
            {!loading && results?.companies.length ? (
              <CommandGroup heading="Companies">
                {results.companies.map((c) => (
                  <CommandItem
                    key={c.id}
                    value={`co-${c.id}`}
                    onSelect={() => go(`/app/companies/${c.id}`)}
                  >
                    <Building2 className="size-4" aria-hidden />
                    <span className="truncate">{c.name}</span>
                    {c.domain_industry ? (
                      <span className="ml-auto text-xs text-muted-foreground">
                        {c.domain_industry}
                      </span>
                    ) : null}
                  </CommandItem>
                ))}
              </CommandGroup>
            ) : null}
            {!loading && results?.contacts.length ? (
              <CommandGroup heading="Contacts">
                {results.contacts.map((c) => (
                  <CommandItem
                    key={c.id}
                    value={`ct-${c.id}`}
                    onSelect={() => go(`/app/contacts?q=${encodeURIComponent(c.name)}`)}
                  >
                    <User className="size-4" aria-hidden />
                    <span className="truncate">{c.name}</span>
                    <span className="ml-auto text-xs text-muted-foreground">
                      {CONTACT_ROLE_LABELS[c.role]}
                      {c.company ? ` · ${c.company}` : ""}
                    </span>
                  </CommandItem>
                ))}
              </CommandGroup>
            ) : null}
          </CommandList>
        </Command>
      </CommandDialog>
    </>
  );
}
