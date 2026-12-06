"use client";

import { useState } from "react";
import Link from "next/link";
import {
  columnVisibilityFeature,
  createColumnHelper,
  createPaginatedRowModel,
  createSortedRowModel,
  rowPaginationFeature,
  rowSelectionFeature,
  rowSortingFeature,
  sortFn_alphanumeric,
  sortFn_datetime,
  sortFn_text,
  tableFeatures,
  useTable,
} from "@tanstack/react-table";
import { ArrowDown, ArrowUp, ArrowUpDown, Columns3, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { SelectField } from "@/components/form/select-field";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { LocalTime } from "@/components/shared/local-time";
import { StatusBadge } from "@/components/shared/status-badge";
import { bulkUpdateStatus, deleteApplications } from "@/lib/actions/applications";
import {
  APPLICATION_STATUSES,
  JOB_SOURCE_LABELS,
  STATUS_LABELS,
  STATUS_RANK,
  WORK_MODE_LABELS,
  type ApplicationStatus,
} from "@/lib/constants";
import { formatDateOnly, formatSalary } from "@/lib/format";
import type { ApplicationListItem } from "@/lib/queries/applications";

const features = tableFeatures({
  rowSortingFeature,
  sortedRowModel: createSortedRowModel(),
  sortFns: { alphanumeric: sortFn_alphanumeric, text: sortFn_text, datetime: sortFn_datetime },
  rowPaginationFeature,
  paginatedRowModel: createPaginatedRowModel(),
  rowSelectionFeature,
  columnVisibilityFeature,
});

const helper = createColumnHelper<typeof features, ApplicationListItem>();

const COLUMN_LABELS: Record<string, string> = {
  company: "Company",
  role_title: "Role",
  status: "Status",
  location: "Location",
  work_mode: "Work mode",
  job_source: "Source",
  resume: "Resume",
  salary: "Salary",
  applied_on: "Applied",
  last_activity_at: "Last activity",
  next_followup_on: "Next follow-up",
};

const columns = helper.columns([
  helper.display({
    id: "select",
    enableSorting: false,
    enableHiding: false,
    header: ({ table }) => (
      <Checkbox
        aria-label="Select all on this page"
        checked={
          table.getIsAllPageRowsSelected()
            ? true
            : table.getIsSomePageRowsSelected()
              ? "indeterminate"
              : false
        }
        onCheckedChange={(v) => table.toggleAllPageRowsSelected(v === true)}
      />
    ),
    cell: ({ row }) => (
      <Checkbox
        aria-label={`Select ${row.original.role_title}`}
        checked={row.getIsSelected()}
        onCheckedChange={(v) => row.toggleSelected(v === true)}
      />
    ),
  }),
  helper.accessor((r) => r.company?.name ?? "", {
    id: "company",
    header: "Company",
    sortFn: "text",
    cell: ({ row }) =>
      row.original.company ? (
        <Link href={`/app/companies/${row.original.company.id}`} className="hover:underline">
          {row.original.company.name}
        </Link>
      ) : (
        "—"
      ),
  }),
  helper.accessor("role_title", {
    header: "Role",
    sortFn: "text",
    cell: ({ row }) => (
      <Link href={`/app/applications/${row.original.id}`} className="font-medium hover:underline">
        {row.original.role_title}
      </Link>
    ),
  }),
  helper.accessor((r) => STATUS_RANK[r.status], {
    id: "status",
    header: "Status",
    cell: ({ row }) => <StatusBadge status={row.original.status} />,
  }),
  helper.accessor((r) => r.location ?? "", { id: "location", header: "Location", sortFn: "text" }),
  helper.accessor((r) => (r.work_mode ? WORK_MODE_LABELS[r.work_mode] : ""), {
    id: "work_mode",
    header: "Work mode",
  }),
  helper.accessor((r) => (r.job_source ? JOB_SOURCE_LABELS[r.job_source] : ""), {
    id: "job_source",
    header: "Source",
  }),
  helper.accessor((r) => r.resume?.name ?? "", {
    id: "resume",
    header: "Resume",
    sortFn: "text",
    cell: ({ row }) =>
      row.original.resume ? (
        <Link href={`/app/resumes/${row.original.resume.id}`} className="hover:underline">
          {row.original.resume.name}
        </Link>
      ) : (
        <span className="text-muted-foreground">—</span>
      ),
  }),
  helper.accessor((r) => r.salary_max ?? r.salary_min ?? -1, {
    id: "salary",
    header: "Salary",
    cell: ({ row }) =>
      formatSalary(row.original.salary_min, row.original.salary_max, row.original.currency),
  }),
  helper.accessor((r) => r.applied_on ?? "", {
    id: "applied_on",
    header: "Applied",
    sortFn: "alphanumeric",
    cell: ({ row }) => formatDateOnly(row.original.applied_on),
  }),
  helper.accessor((r) => r.last_activity_at, {
    id: "last_activity_at",
    header: "Last activity",
    sortFn: "alphanumeric",
    cell: ({ row }) => <LocalTime iso={row.original.last_activity_at} variant="relative" />,
  }),
  helper.accessor((r) => r.next_followup_on ?? "", {
    id: "next_followup_on",
    header: "Next follow-up",
    sortFn: "alphanumeric",
    cell: ({ row }) => formatDateOnly(row.original.next_followup_on),
  }),
]);

export function ApplicationsTable({ data }: { data: ApplicationListItem[] }) {
  const [bulkStatus, setBulkStatus] = useState<string>("");
  const [busy, setBusy] = useState(false);
  const table = useTable({
    features,
    columns,
    data,
    getRowId: (row) => row.id,
    initialState: {
      sorting: [{ id: "last_activity_at", desc: true }],
      pagination: { pageIndex: 0, pageSize: 25 },
      columnVisibility: { job_source: false, salary: false, next_followup_on: false },
    },
  });

  const selectedIds = Object.keys(table.state.rowSelection ?? {}).filter(
    (id) => table.state.rowSelection[id],
  );
  const { pageIndex, pageSize } = table.state.pagination;
  const total = data.length;

  const applyBulkStatus = async (status: ApplicationStatus) => {
    setBusy(true);
    const res = await bulkUpdateStatus({ ids: selectedIds, status });
    setBusy(false);
    setBulkStatus("");
    if (!res.ok) return toast.error(res.error);
    toast.success(`Moved ${res.data.updated} to ${STATUS_LABELS[status]}`);
    table.resetRowSelection();
  };

  const bulkDelete = async () => {
    const res = await deleteApplications({ ids: selectedIds });
    if (!res.ok) {
      toast.error(res.error);
      return false;
    }
    toast.success(`Deleted ${res.data.deleted} application(s)`);
    table.resetRowSelection();
  };

  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap items-center gap-2">
        {selectedIds.length > 0 ? (
          <div
            className="flex flex-wrap items-center gap-2 rounded-md bg-muted px-3 py-1.5"
            role="region"
            aria-label="Bulk actions"
          >
            <span className="text-sm font-medium">{selectedIds.length} selected</span>
            <div className="w-48">
              <SelectField
                id="bulk-status"
                value={bulkStatus}
                placeholder="Change status…"
                onChange={(v) => {
                  setBulkStatus(v);
                  if (v) void applyBulkStatus(v as ApplicationStatus);
                }}
                options={APPLICATION_STATUSES.map((s) => ({ value: s, label: STATUS_LABELS[s] }))}
              />
            </div>
            <ConfirmDialog
              title={`Delete ${selectedIds.length} application(s)?`}
              description="Their interview rounds, contacts links and status history are deleted too."
              onConfirm={bulkDelete}
              trigger={
                <Button variant="outline" size="sm" disabled={busy}>
                  <Trash2 className="size-4" aria-hidden /> Delete
                </Button>
              }
            />
            <Button variant="ghost" size="sm" onClick={() => table.resetRowSelection()}>
              Clear
            </Button>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground" aria-live="polite">
            {total} application{total === 1 ? "" : "s"}
          </p>
        )}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" size="sm" className="ml-auto">
              <Columns3 className="size-4" aria-hidden /> Columns
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuLabel>Show columns</DropdownMenuLabel>
            {table
              .getAllLeafColumns()
              .filter((c) => c.getCanHide())
              .map((c) => (
                <DropdownMenuCheckboxItem
                  key={c.id}
                  checked={c.getIsVisible()}
                  onCheckedChange={(v) => c.toggleVisibility(v === true)}
                  onSelect={(e) => e.preventDefault()}
                >
                  {COLUMN_LABELS[c.id] ?? c.id}
                </DropdownMenuCheckboxItem>
              ))}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <div className="overflow-x-auto rounded-lg border">
        <Table>
          <TableHeader>
            {table.getHeaderGroups().map((group) => (
              <TableRow key={group.id}>
                {group.headers.map((header) => {
                  const sorted = header.column.getIsSorted();
                  return (
                    <TableHead
                      key={header.id}
                      className={header.column.id === "select" ? "w-10" : undefined}
                      aria-sort={
                        sorted === "asc"
                          ? "ascending"
                          : sorted === "desc"
                            ? "descending"
                            : undefined
                      }
                    >
                      {header.isPlaceholder ? null : header.column.getCanSort() ? (
                        <button
                          type="button"
                          className="inline-flex items-center gap-1 rounded outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
                          onClick={header.column.getToggleSortingHandler()}
                        >
                          <table.FlexRender header={header} />
                          {sorted === "asc" ? (
                            <ArrowUp className="size-3.5" aria-hidden />
                          ) : sorted === "desc" ? (
                            <ArrowDown className="size-3.5" aria-hidden />
                          ) : (
                            <ArrowUpDown className="size-3.5 opacity-40" aria-hidden />
                          )}
                        </button>
                      ) : (
                        <table.FlexRender header={header} />
                      )}
                    </TableHead>
                  );
                })}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {table.getRowModel().rows.map((row) => (
              <TableRow key={row.id} data-state={row.getIsSelected() ? "selected" : undefined}>
                {row.getVisibleCells().map((cell) => (
                  <TableCell key={cell.id} className="whitespace-nowrap">
                    <table.FlexRender cell={cell} />
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      {total > pageSize ? (
        <nav className="flex items-center justify-end gap-2 text-sm" aria-label="Pagination">
          <span className="text-muted-foreground">
            Page {pageIndex + 1} of {table.getPageCount()}
          </span>
          <Button
            variant="outline"
            size="sm"
            onClick={() => table.previousPage()}
            disabled={!table.getCanPreviousPage()}
          >
            Previous
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => table.nextPage()}
            disabled={!table.getCanNextPage()}
          >
            Next
          </Button>
        </nav>
      ) : null}
    </div>
  );
}
