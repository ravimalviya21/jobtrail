import Link from "next/link";
import { MapPin } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { CompanyActions } from "@/components/companies/company-actions";
import { PriorityBadge } from "@/components/shared/priority-badge";
import { StatusBadge } from "@/components/shared/status-badge";
import { COMPANY_SIZE_LABELS } from "@/lib/constants";
import type { CompanyListItem } from "@/lib/queries/companies";

const locationText = (c: CompanyListItem) =>
  c.locations.length ? c.locations.join(", ") : (c.hq_location ?? "—");

function strip(c: CompanyListItem) {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { application_count, top_status, ...company } = c;
  return company;
}

export function CompaniesTable({ companies }: { companies: CompanyListItem[] }) {
  return (
    <div className="rounded-lg border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Company</TableHead>
            <TableHead>Industry</TableHead>
            <TableHead className="hidden md:table-cell">Locations</TableHead>
            <TableHead className="hidden lg:table-cell">Size</TableHead>
            <TableHead>Priority</TableHead>
            <TableHead className="text-right">Applications</TableHead>
            <TableHead>Furthest stage</TableHead>
            <TableHead className="w-10">
              <span className="sr-only">Actions</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {companies.map((c) => (
            <TableRow key={c.id}>
              <TableCell className="font-medium">
                <Link href={`/app/companies/${c.id}`} className="hover:underline">
                  {c.name}
                </Link>
              </TableCell>
              <TableCell>{c.domain_industry ?? "—"}</TableCell>
              <TableCell className="hidden max-w-56 truncate md:table-cell">
                {locationText(c)}
              </TableCell>
              <TableCell className="hidden lg:table-cell">
                {c.size ? COMPANY_SIZE_LABELS[c.size] : "—"}
              </TableCell>
              <TableCell>
                <PriorityBadge priority={c.priority} />
              </TableCell>
              <TableCell className="text-right tabular-nums">{c.application_count}</TableCell>
              <TableCell>
                {c.top_status ? (
                  <StatusBadge status={c.top_status} />
                ) : (
                  <span className="text-xs text-muted-foreground">Not applied</span>
                )}
              </TableCell>
              <TableCell>
                <CompanyActions company={strip(c)} applicationCount={c.application_count} />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

export function CompaniesCards({ companies }: { companies: CompanyListItem[] }) {
  return (
    <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {companies.map((c) => (
        <li key={c.id}>
          <Card className="h-full">
            <CardHeader className="flex flex-row items-start justify-between gap-2">
              <div className="min-w-0">
                <CardTitle className="truncate">
                  <Link href={`/app/companies/${c.id}`} className="hover:underline">
                    {c.name}
                  </Link>
                </CardTitle>
                <p className="text-sm text-muted-foreground">
                  {c.domain_industry ?? "No industry"}
                </p>
              </div>
              <CompanyActions company={strip(c)} applicationCount={c.application_count} />
            </CardHeader>
            <CardContent className="grid gap-3 text-sm">
              <p className="flex items-center gap-1 truncate text-muted-foreground">
                <MapPin className="size-3.5 shrink-0" aria-hidden /> {locationText(c)}
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <PriorityBadge priority={c.priority} />
                {c.top_status ? <StatusBadge status={c.top_status} /> : null}
                <span className="ml-auto text-xs text-muted-foreground">
                  {c.application_count} application{c.application_count === 1 ? "" : "s"}
                </span>
              </div>
              {c.tags.length ? (
                <div className="flex flex-wrap gap-1">
                  {c.tags.map((t) => (
                    <span key={t} className="rounded bg-muted px-1.5 py-0.5 text-xs">
                      {t}
                    </span>
                  ))}
                </div>
              ) : null}
            </CardContent>
          </Card>
        </li>
      ))}
    </ul>
  );
}
