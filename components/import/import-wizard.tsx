"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import Papa from "papaparse";
import { AlertCircle, CheckCircle2, Download, FileUp, Loader2, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { SelectField } from "@/components/form/select-field";
import { useLookups } from "@/components/providers/lookups-provider";
import { importRows, type ImportResult } from "@/lib/actions/import";
import {
  IMPORT_FIELDS,
  IMPORT_MAX_ROWS,
  autoMap,
  validateRows,
  type ImportType,
} from "@/lib/csv/import";
import { cn } from "@/lib/utils";

const STEPS = ["Upload", "Map columns", "Preview", "Import"] as const;
const MAX_BYTES = 10 * 1024 * 1024;
const PREVIEW_ROWS = 100;

type Parsed = { fileName: string; headers: string[]; records: Record<string, string>[] };

export function ImportWizard() {
  const { resumes } = useLookups();
  const [step, setStep] = useState(0);
  const [type, setType] = useState<ImportType>("applications");
  const [parsed, setParsed] = useState<Parsed | null>(null);
  const [parseError, setParseError] = useState<string>();
  const [mapping, setMapping] = useState<Record<string, string>>({});
  const [result, setResult] = useState<ImportResult | null>(null);
  const [importError, setImportError] = useState<string>();
  const [pending, startTransition] = useTransition();

  const fields = IMPORT_FIELDS[type];
  const missingRequired = fields.filter((f) => f.required && !mapping[f.key]);
  const validation = useMemo(
    () =>
      parsed && step >= 2
        ? validateRows(type, parsed.records, mapping, { resumeNames: resumes.map((r) => r.name) })
        : [],
    [parsed, step, type, mapping, resumes],
  );
  const validRows = validation.filter((r) => r.ok);
  const invalidRows = validation.filter((r) => !r.ok);

  const reset = () => {
    setStep(0);
    setParsed(null);
    setParseError(undefined);
    setMapping({});
    setResult(null);
    setImportError(undefined);
  };

  const onFile = (file: File | undefined) => {
    setParseError(undefined);
    if (!file) return;
    if (file.size > MAX_BYTES) return setParseError("That file is over 10 MB.");
    if (!/\.(csv|txt)$/i.test(file.name) && !file.type.includes("csv")) {
      return setParseError("Choose a .csv file.");
    }
    Papa.parse<Record<string, string>>(file, {
      header: true,
      skipEmptyLines: "greedy",
      transformHeader: (h) => h.replace(/^﻿/, "").trim(),
      complete: (res) => {
        const headers = (res.meta.fields ?? []).filter(Boolean);
        if (headers.length === 0) return setParseError("No header row found.");
        if (res.data.length === 0) return setParseError("The file has a header but no rows.");
        if (res.data.length > IMPORT_MAX_ROWS) {
          return setParseError(
            `The file has ${res.data.length.toLocaleString()} rows; the limit is ${IMPORT_MAX_ROWS.toLocaleString()} per import. Split it into smaller files.`,
          );
        }
        setParsed({ fileName: file.name, headers, records: res.data });
        setMapping(autoMap(type, headers));
        setStep(1);
      },
      error: (err) => setParseError(`Couldn't read the file: ${err.message}`),
    });
  };

  const runImport = () => {
    if (!parsed) return;
    // Send only valid rows, keyed by field (the server re-validates every one).
    const rows = validRows.map((r) => {
      const record = parsed.records[r.index];
      return Object.fromEntries(
        fields.flatMap((f) => (mapping[f.key] ? [[f.key, record[mapping[f.key]] ?? ""]] : [])),
      );
    });
    setImportError(undefined);
    startTransition(async () => {
      const res = await importRows({ type, rows });
      if (!res.ok) {
        setImportError(res.error);
        toast.error(res.error);
        return;
      }
      // Server row numbers refer to the subset we sent; translate back to file rows.
      const skipped = res.data.skipped.map((s) => ({
        ...s,
        row: validRows[s.row]?.index ?? s.row,
      }));
      setResult({ ...res.data, skipped });
      setStep(3);
      toast.success(`Imported ${res.data.imported} ${type}`);
    });
  };

  return (
    <div className="grid gap-6">
      <ol className="flex flex-wrap items-center gap-2 text-sm" aria-label="Import steps">
        {STEPS.map((s, i) => (
          <li
            key={s}
            className="flex items-center gap-2"
            aria-current={i === step ? "step" : undefined}
          >
            <span
              className={cn(
                "flex size-6 items-center justify-center rounded-full border text-xs font-medium",
                i < step && "border-primary bg-primary text-primary-foreground",
                i === step && "border-primary text-foreground",
                i > step && "text-muted-foreground",
              )}
            >
              {i + 1}
            </span>
            <span className={i === step ? "font-medium" : "text-muted-foreground"}>{s}</span>
            {i < STEPS.length - 1 ? <span className="mx-1 h-px w-6 bg-border" aria-hidden /> : null}
          </li>
        ))}
      </ol>

      {step === 0 ? (
        <Card>
          <CardHeader>
            <CardTitle>Upload a CSV</CardTitle>
            <CardDescription>
              Up to {IMPORT_MAX_ROWS.toLocaleString()} rows. The first row must be column headers.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-5">
            <fieldset className="grid gap-2">
              <legend className="mb-1 text-sm font-medium">What are you importing?</legend>
              <RadioGroup
                value={type}
                onValueChange={(v) => setType(v as ImportType)}
                className="flex gap-6"
              >
                {(["applications", "companies"] as const).map((t) => (
                  <div key={t} className="flex items-center gap-2">
                    <RadioGroupItem id={`type-${t}`} value={t} />
                    <Label htmlFor={`type-${t}`} className="capitalize">
                      {t}
                    </Label>
                  </div>
                ))}
              </RadioGroup>
              <p className="text-xs text-muted-foreground">
                {type === "applications"
                  ? "Companies are matched by name (case-insensitive) and created if they don't exist."
                  : "Companies whose names already exist are skipped."}
              </p>
            </fieldset>
            <div className="grid gap-1.5">
              <Label htmlFor="csv-file">CSV file</Label>
              <Input
                id="csv-file"
                type="file"
                accept=".csv,text/csv"
                aria-invalid={parseError ? true : undefined}
                aria-describedby={parseError ? "csv-error" : undefined}
                onChange={(e) => onFile(e.target.files?.[0])}
              />
              {parseError ? (
                <p id="csv-error" className="text-sm text-destructive" role="alert">
                  {parseError}
                </p>
              ) : null}
            </div>
            <div>
              <Button asChild variant="outline" size="sm">
                <a href={`/api/import/template?type=${type}`} download>
                  <Download className="size-4" aria-hidden /> Download {type} template
                </a>
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : null}

      {step === 1 && parsed ? (
        <Card>
          <CardHeader>
            <CardTitle>Map columns</CardTitle>
            <CardDescription>
              {parsed.fileName}: {parsed.records.length.toLocaleString()} rows,{" "}
              {parsed.headers.length} columns. We matched what we could; check the rest.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4">
            <div className="grid gap-3 sm:grid-cols-2">
              {fields.map((f) => {
                const sample = mapping[f.key]
                  ? parsed.records.find((r) => r[mapping[f.key]]?.trim())?.[mapping[f.key]]
                  : undefined;
                return (
                  <div key={f.key} className="grid gap-1">
                    <Label htmlFor={`map-${f.key}`}>
                      {f.label}
                      {f.required ? <span className="text-destructive"> *</span> : null}
                    </Label>
                    <SelectField
                      id={`map-${f.key}`}
                      value={mapping[f.key] ?? ""}
                      allowNone
                      noneLabel="Don't import"
                      placeholder="Don't import"
                      invalid={f.required && !mapping[f.key]}
                      onChange={(v) =>
                        setMapping((m) => {
                          const next = { ...m };
                          if (v) next[f.key] = v;
                          else delete next[f.key];
                          return next;
                        })
                      }
                      options={parsed.headers.map((h) => ({ value: h, label: h }))}
                    />
                    <p className="truncate text-xs text-muted-foreground">
                      {sample ? `e.g. “${sample.slice(0, 60)}”` : (f.hint ?? " ")}
                    </p>
                  </div>
                );
              })}
            </div>
            {missingRequired.length ? (
              <p className="text-sm text-destructive" role="alert">
                Map a column to: {missingRequired.map((f) => f.label).join(", ")}.
              </p>
            ) : null}
            <div className="flex justify-between">
              <Button variant="outline" onClick={reset}>
                Back
              </Button>
              <Button onClick={() => setStep(2)} disabled={missingRequired.length > 0}>
                Preview
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : null}

      {step === 2 && parsed ? (
        <Card>
          <CardHeader>
            <CardTitle>Preview</CardTitle>
            <CardDescription>
              <span className="font-medium text-foreground">
                {validRows.length.toLocaleString()}
              </span>{" "}
              ready to import
              {invalidRows.length ? (
                <>
                  ,{" "}
                  <span className="font-medium text-destructive">
                    {invalidRows.length.toLocaleString()}
                  </span>{" "}
                  with errors (they’ll be skipped)
                </>
              ) : null}
              .
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4">
            <div className="max-h-[55svh] overflow-auto rounded-md border">
              <Table>
                <TableHeader className="sticky top-0 bg-background">
                  <TableRow>
                    <TableHead className="w-14">Row</TableHead>
                    <TableHead className="w-20">Check</TableHead>
                    {fields
                      .filter((f) => mapping[f.key])
                      .map((f) => (
                        <TableHead key={f.key}>{f.label}</TableHead>
                      ))}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {[...invalidRows, ...validRows].slice(0, PREVIEW_ROWS).map((r) => (
                    <TableRow key={r.index} className={r.ok ? undefined : "bg-destructive/5"}>
                      <TableCell className="text-muted-foreground tabular-nums">
                        {r.index + 2}
                      </TableCell>
                      <TableCell>
                        {r.ok ? (
                          <CheckCircle2 className="size-4 text-emerald-600" aria-label="Valid" />
                        ) : (
                          <span className="flex items-start gap-1 text-xs text-destructive">
                            <AlertCircle className="mt-0.5 size-3.5 shrink-0" aria-hidden />
                            <span className="min-w-48 whitespace-normal">
                              {r.errors.join("; ")}
                            </span>
                          </span>
                        )}
                      </TableCell>
                      {fields
                        .filter((f) => mapping[f.key])
                        .map((f) => (
                          <TableCell key={f.key} className="max-w-56 truncate">
                            {parsed.records[r.index][mapping[f.key]]}
                          </TableCell>
                        ))}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            {validation.length > PREVIEW_ROWS ? (
              <p className="text-xs text-muted-foreground">
                Showing {PREVIEW_ROWS} of {validation.length.toLocaleString()} rows (rows with
                errors first). Row numbers match the spreadsheet (header = row 1).
              </p>
            ) : null}
            {importError ? (
              <Alert variant="destructive">
                <AlertCircle className="size-4" aria-hidden />
                <AlertTitle>Import failed</AlertTitle>
                <AlertDescription>{importError}</AlertDescription>
              </Alert>
            ) : null}
            <div className="flex justify-between">
              <Button variant="outline" onClick={() => setStep(1)} disabled={pending}>
                Back
              </Button>
              <Button onClick={runImport} disabled={pending || validRows.length === 0}>
                {pending ? (
                  <Loader2 className="size-4 animate-spin" aria-hidden />
                ) : (
                  <FileUp className="size-4" aria-hidden />
                )}
                {pending ? "Importing…" : `Import ${validRows.length.toLocaleString()} ${type}`}
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : null}

      {step === 3 && result ? (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CheckCircle2 className="size-5 text-emerald-600" aria-hidden /> Import complete
            </CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4">
            <ul className="flex flex-wrap gap-2">
              <Badge variant="secondary">
                {result.imported} {type} imported
              </Badge>
              {type === "applications" ? (
                <Badge variant="secondary">{result.companiesCreated} new companies</Badge>
              ) : null}
              {result.skipped.length || invalidRows.length ? (
                <Badge variant="outline">
                  {result.skipped.length + invalidRows.length} skipped
                </Badge>
              ) : null}
            </ul>
            {result.skipped.length ? (
              <ul className="max-h-48 overflow-auto text-sm text-muted-foreground">
                {result.skipped.map((s) => (
                  <li key={s.row}>
                    Row {s.row + 2}: {s.reason}
                  </li>
                ))}
              </ul>
            ) : null}
            <div className="flex flex-wrap gap-2">
              <Button asChild>
                <Link href={type === "applications" ? "/app/applications" : "/app/companies"}>
                  View {type}
                </Link>
              </Button>
              <Button variant="outline" onClick={reset}>
                <RotateCcw className="size-4" aria-hidden /> Import another file
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
