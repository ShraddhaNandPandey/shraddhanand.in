import { NextResponse } from "next/server";
import { db } from "@/lib/adapters/db";
import { requireAdmin, UnauthorizedError } from "@/lib/adapters/auth";
import { matchesNormalized } from "@/lib/adapters/search";

export const runtime = "nodejs";

const CSV_HEADERS = ["subject", "name", "email", "organization", "pathway", "topic", "status", "received_at", "archived"];

function csvCell(value: string | null | undefined): string {
  let safe = value ?? "";
  if (/^[=+\-@\t\r]/.test(safe)) {
    safe = `'${safe}`;
  }
  if (/[",\n\r]/.test(safe)) return `"${safe.replace(/"/g, '""')}"`;
  return safe;
}

/** CSV export of inquiries (v2 §9.2 #14) — admin-only, respects the same filters as the list. */
export async function GET(request: Request) {
  try {
    await requireAdmin();
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ error: "Authentication required." }, { status: 401 });
    }
    throw error;
  }

  const url = new URL(request.url);
  const q = url.searchParams.get("q") ?? "";
  const status = url.searchParams.get("status") ?? "";
  const pathway = url.searchParams.get("pathway") ?? "";
  const archived = url.searchParams.get("archived") ?? "active";

  const all = await db.inquiry.findMany({ orderBy: { createdAt: "desc" } });
  const filtered = all.filter((inquiry) => {
    if (archived === "active" && inquiry.archivedAt) return false;
    if (archived === "archived" && !inquiry.archivedAt) return false;
    if (status && inquiry.status !== status) return false;
    if (pathway && inquiry.pathway !== pathway) return false;
    if (q && !matchesNormalized(`${inquiry.name} ${inquiry.email} ${inquiry.subject} ${inquiry.message} ${inquiry.organization ?? ""}`, q)) return false;
    return true;
  });

  const lines = [
    CSV_HEADERS.join(","),
    ...filtered.map((inquiry) =>
      [
        csvCell(inquiry.subject), csvCell(inquiry.name), csvCell(inquiry.email), csvCell(inquiry.organization),
        csvCell(inquiry.pathway), csvCell(inquiry.topic), csvCell(inquiry.status),
        csvCell(inquiry.createdAt.toISOString()), csvCell(inquiry.archivedAt ? "yes" : "no"),
      ].join(",")
    ),
  ];

  const filename = `inquiries-${new Date().toISOString().slice(0, 10)}.csv`;
  return new NextResponse(lines.join("\r\n"), {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}
