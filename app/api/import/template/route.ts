import { NextResponse, type NextRequest } from "next/server";
import { IMPORT_TYPES, templateCsv, type ImportType } from "@/lib/csv/import";

/** GET /api/import/template?type=applications|companies: a header row plus one example row. */
export function GET(request: NextRequest) {
  const type = request.nextUrl.searchParams.get("type") as ImportType | null;
  if (!type || !IMPORT_TYPES.includes(type)) {
    return NextResponse.json({ error: "type must be applications or companies" }, { status: 400 });
  }
  return new NextResponse(templateCsv(type), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="jobtrail-${type}-template.csv"`,
    },
  });
}
