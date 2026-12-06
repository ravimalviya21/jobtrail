import type { Metadata } from "next";
import Link from "next/link";
import { Handshake, SearchX, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { AddContactButton } from "@/components/contacts/add-contact-button";
import { ContactQuickActions } from "@/components/contacts/contact-quick-actions";
import { SimpleFilterBar } from "@/components/filters/simple-filter-bar";
import { EmptyState } from "@/components/shared/empty-state";
import { ExportButton } from "@/components/shared/export-button";
import { PageHeader } from "@/components/shared/page-header";
import { CONTACT_ROLES, CONTACT_ROLE_LABELS } from "@/lib/constants";
import { formatDateOnly } from "@/lib/format";
import { getContacts } from "@/lib/queries/contacts";
import { getLookups } from "@/lib/queries/lookups";
import { isUuid, listParam, stringParam } from "@/lib/search-params";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Contacts" };

export default async function ContactsPage({ searchParams }: PageProps<"/app/contacts">) {
  const sp = await searchParams;
  const filters = {
    q: stringParam(sp.q).slice(0, 100),
    role: listParam(sp.role, CONTACT_ROLES),
    company: listParam(sp.company).filter(isUuid),
    referrer: stringParam(sp.referrer) === "1",
  };
  const filtered = Boolean(
    filters.q || filters.role.length || filters.company.length || filters.referrer,
  );
  const supabase = await createClient();
  const [contacts, lookups] = await Promise.all([
    getContacts(supabase, filters),
    getLookups(supabase),
  ]);

  return (
    <>
      <PageHeader
        title="Contacts"
        description="Recruiters, referrers and hiring managers, and the applications they’re tied to."
        actions={
          <>
            <ExportButton type="contacts" />
            <AddContactButton />
          </>
        }
      />
      <SimpleFilterBar
        search={{ placeholder: "Search name, email, notes…" }}
        filters={[
          {
            kind: "multi",
            key: "role",
            label: "Role",
            options: CONTACT_ROLES.map((r) => ({ value: r, label: CONTACT_ROLE_LABELS[r] })),
          },
          {
            kind: "multi",
            key: "company",
            label: "Company",
            options: lookups.companies.map((c) => ({ value: c.id, label: c.name })),
          },
          { kind: "toggle", key: "referrer", label: "Referrers only" },
        ]}
      />
      {contacts.length === 0 ? (
        <EmptyState
          icon={filtered ? SearchX : Users}
          title={filtered ? "No contacts match these filters" : "No contacts yet"}
          description={
            filtered
              ? "Try clearing some filters."
              : "Add the people you talk to, and link them to applications. Mark referrers to see which referrals land interviews."
          }
          action={filtered ? undefined : <AddContactButton label="Add your first contact" />}
        />
      ) : (
        <div className="overflow-x-auto rounded-lg border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Company</TableHead>
                <TableHead>Role</TableHead>
                <TableHead>Applications</TableHead>
                <TableHead>Last contacted</TableHead>
                <TableHead className="w-0">
                  <span className="sr-only">Actions</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {contacts.map((c) => {
                const referred = c.links.filter((l) => l.is_referrer && l.application);
                return (
                  <TableRow key={c.id}>
                    <TableCell className="align-top">
                      <div className="font-medium">{c.name}</div>
                      {c.email ? (
                        <div className="text-xs text-muted-foreground">{c.email}</div>
                      ) : null}
                    </TableCell>
                    <TableCell className="align-top">
                      {c.company ? (
                        <Link href={`/app/companies/${c.company.id}`} className="hover:underline">
                          {c.company.name}
                        </Link>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    <TableCell className="align-top">
                      <div className="flex flex-wrap gap-1">
                        <Badge variant="outline">{CONTACT_ROLE_LABELS[c.role]}</Badge>
                        {referred.length ? (
                          <Badge variant="secondary" className="gap-1">
                            <Handshake className="size-3" aria-hidden /> Referred {referred.length}
                          </Badge>
                        ) : null}
                      </div>
                    </TableCell>
                    <TableCell className="max-w-72 align-top">
                      {c.links.length === 0 ? (
                        <span className="text-muted-foreground">—</span>
                      ) : (
                        <ul className="grid gap-0.5 text-sm">
                          {c.links.slice(0, 3).map((l) =>
                            l.application ? (
                              <li key={l.application.id} className="truncate">
                                <Link
                                  href={`/app/applications/${l.application.id}`}
                                  className="hover:underline"
                                >
                                  {l.application.role_title}
                                </Link>
                                {l.is_referrer ? (
                                  <span className="text-muted-foreground"> · referrer</span>
                                ) : null}
                              </li>
                            ) : null,
                          )}
                          {c.links.length > 3 ? (
                            <li className="text-xs text-muted-foreground">
                              +{c.links.length - 3} more
                            </li>
                          ) : null}
                        </ul>
                      )}
                    </TableCell>
                    <TableCell className="align-top whitespace-nowrap">
                      {formatDateOnly(c.last_contacted_on)}
                    </TableCell>
                    <TableCell className="align-top">
                      <ContactQuickActions contact={c} />
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}
    </>
  );
}
