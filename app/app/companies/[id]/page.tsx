import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ExternalLink, ListChecks, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { AddApplicationButton } from "@/components/applications/add-application-button";
import { CompanyActions } from "@/components/companies/company-actions";
import { EmptyState } from "@/components/shared/empty-state";
import { LocalTime } from "@/components/shared/local-time";
import { PriorityBadge } from "@/components/shared/priority-badge";
import { StatusBadge } from "@/components/shared/status-badge";
import { COMPANY_SIZE_LABELS, CONTACT_ROLE_LABELS, WORK_MODE_LABELS } from "@/lib/constants";
import { formatDateOnly } from "@/lib/format";
import { getCompany } from "@/lib/queries/companies";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Company" };

export default async function CompanyPage({ params }: PageProps<"/app/companies/[id]">) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const supabase = await createClient();
  const company = await getCompany(supabase, id);
  if (!company) notFound();

  const [{ data: applications }, { data: contacts }] = await Promise.all([
    supabase
      .from("applications")
      .select(
        "id, role_title, status, location, work_mode, applied_on, last_activity_at, resume:resume_versions!applications_resume_fk ( name )",
      )
      .eq("company_id", id)
      .order("updated_at", { ascending: false }),
    supabase
      .from("contacts")
      .select("id, name, role, email, linkedin_url")
      .eq("company_id", id)
      .order("name"),
  ]);

  const info: [string, React.ReactNode][] = [
    ["Industry", company.domain_industry ?? "—"],
    ["Size", company.size ? COMPANY_SIZE_LABELS[company.size] : "—"],
    ["HQ", company.hq_location ?? "—"],
    ["Locations", company.locations.length ? company.locations.join(", ") : "—"],
  ];

  return (
    <div className="grid gap-6">
      <Link
        href="/app/companies"
        className="inline-flex w-fit items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" aria-hidden /> Companies
      </Link>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-semibold tracking-tight">{company.name}</h1>
            <PriorityBadge priority={company.priority} />
          </div>
          <div className="mt-1 flex flex-wrap gap-3 text-sm text-muted-foreground">
            {company.website ? (
              <a
                href={company.website}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 hover:underline"
              >
                Website <ExternalLink className="size-3" aria-hidden />
              </a>
            ) : null}
            {company.linkedin_url ? (
              <a
                href={company.linkedin_url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 hover:underline"
              >
                LinkedIn <ExternalLink className="size-3" aria-hidden />
              </a>
            ) : null}
          </div>
        </div>
        <div className="flex gap-2">
          <AddApplicationButton companyId={company.id} />
          <CompanyActions
            company={company}
            applicationCount={applications?.length ?? 0}
            layout="buttons"
            redirectOnDelete="/app/companies"
          />
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-1">
          <CardHeader>
            <CardTitle>Details</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-3 text-sm">
            <dl className="grid grid-cols-[6rem_1fr] gap-y-2">
              {info.map(([k, v]) => (
                <div key={k} className="contents">
                  <dt className="text-muted-foreground">{k}</dt>
                  <dd>{v}</dd>
                </div>
              ))}
            </dl>
            {company.tags.length ? (
              <div className="flex flex-wrap gap-1">
                {company.tags.map((t) => (
                  <Badge key={t} variant="secondary">
                    {t}
                  </Badge>
                ))}
              </div>
            ) : null}
            <div>
              <h3 className="mb-1 text-muted-foreground">Notes</h3>
              <p className="whitespace-pre-wrap">{company.notes || "No notes yet."}</p>
            </div>
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Applications ({applications?.length ?? 0})</CardTitle>
          </CardHeader>
          <CardContent>
            {!applications?.length ? (
              <EmptyState
                icon={ListChecks}
                title="No applications here yet"
                action={<AddApplicationButton companyId={company.id} variant="outline" />}
              />
            ) : (
              <ul className="divide-y">
                {applications.map((a) => (
                  <li key={a.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-3">
                    <Link
                      href={`/app/applications/${a.id}`}
                      className="font-medium hover:underline"
                    >
                      {a.role_title}
                    </Link>
                    <StatusBadge status={a.status} />
                    <span className="text-sm text-muted-foreground">
                      {[a.location, a.work_mode ? WORK_MODE_LABELS[a.work_mode] : null]
                        .filter(Boolean)
                        .join(" · ")}
                    </span>
                    <span className="ml-auto text-xs text-muted-foreground">
                      {a.applied_on ? `Applied ${formatDateOnly(a.applied_on)}` : "Not applied"} ·
                      active <LocalTime iso={a.last_activity_at} variant="relative" />
                      {a.resume ? ` · ${a.resume.name}` : ""}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-3">
          <CardHeader>
            <CardTitle>Contacts ({contacts?.length ?? 0})</CardTitle>
          </CardHeader>
          <CardContent>
            {!contacts?.length ? (
              <EmptyState
                icon={Users}
                title="No contacts at this company"
                description={
                  <Link href="/app/contacts" className="underline">
                    Add a contact
                  </Link>
                }
              />
            ) : (
              <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {contacts.map((c) => (
                  <li key={c.id} className="rounded-md border p-3 text-sm">
                    <div className="font-medium">{c.name}</div>
                    <div className="text-muted-foreground">{CONTACT_ROLE_LABELS[c.role]}</div>
                    {c.email ? (
                      <a className="hover:underline" href={`mailto:${c.email}`}>
                        {c.email}
                      </a>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
