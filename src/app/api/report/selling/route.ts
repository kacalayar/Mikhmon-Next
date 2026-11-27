import { NextRequest, NextResponse } from "next/server";
import { withRouterClient } from "@/lib/session";

const MONTHS = [
  "jan",
  "feb",
  "mar",
  "apr",
  "may",
  "jun",
  "jul",
  "aug",
  "sep",
  "oct",
  "nov",
  "dec",
];

function matchesDateFilter(
  record: Record<string, string>,
  recordDate: string,
  idhr: string | null,
  idbl: string | null,
): boolean {
  if (idhr) {
    if (record.source === idhr || recordDate === idhr) return true;
    const m = idhr.toLowerCase().match(/^([a-z]{3})\/(\d{2})\/(\d{4})$/);
    if (m) {
      const mm = String(MONTHS.indexOf(m[1]) + 1).padStart(2, "0");
      const v7Date = `${m[3]}-${mm}-${m[2]}`;
      return record.source === v7Date || recordDate === v7Date;
    }
    return false;
  }

  if (idbl) {
    if (record.owner === idbl) return true;
    const m = idbl.toLowerCase().match(/^([a-z]{3})(\d{4})$/);
    if (m) {
      const mm = String(MONTHS.indexOf(m[1]) + 1).padStart(2, "0");
      return (
        recordDate.toLowerCase().startsWith(`${m[1]}/`) &&
        recordDate.endsWith(`/${m[2]}`)
      ) || recordDate.startsWith(`${m[2]}-${mm}-`);
    }
    return false;
  }

  return true;
}

export async function GET(request: NextRequest) {
  return withRouterClient(
    request,
    "readonly",
    "Failed to get sales report",
    async ({ client, headers }) => {
      const { searchParams } = new URL(request.url);
      const idhr = searchParams.get("idhr");
      const idbl = searchParams.get("idbl");

      const scripts = await client.write("/system/script/print", [
        "?comment=mikhmon",
      ]);

      const sales = scripts
        .filter((script) => {
          const s = script as Record<string, string>;
          const recordDate = (s.name || "").split("-|-")[0] || "";
          return matchesDateFilter(s, recordDate, idhr, idbl);
        })
        .map((script) => {
          const s = script as Record<string, string>;
          const name = s.name || "";
          const parts = name.split("-|-");

          return {
            id: s[".id"],
            name: s.name,
            date: parts[0] || "-",
            time: parts[1] || "-",
            username: parts[2] || "-",
            price: parts[3] || "0",
            profile: parts[7] || "-",
            comment: parts[8] || "-",
            source: s.source || "",
            owner: s.owner || "",
          };
        })
        .reverse();

      return NextResponse.json({ success: true, data: sales }, { headers });
    },
  );
}

export async function DELETE(request: NextRequest) {
  return withRouterClient(
    request,
    "api",
    "Failed to delete records",
    async ({ client, headers }) => {
      const { searchParams } = new URL(request.url);
      const idhr = searchParams.get("idhr");
      const idbl = searchParams.get("idbl");

      if (!idhr && !idbl) {
        return NextResponse.json(
          { success: false, error: "idhr or idbl is required" },
          { status: 400, headers },
        );
      }

      const scripts = await client.write("/system/script/print", [
        "?comment=mikhmon",
      ]);

      let deletedCount = 0;
      for (const script of scripts) {
        const s = script as Record<string, string>;
        const recordDate = (s.name || "").split("-|-")[0] || "";
        if (matchesDateFilter(s, recordDate, idhr, idbl)) {
          await client.write("/system/script/remove", [`=.id=${s[".id"]}`]);
          deletedCount++;
        }
      }

      return NextResponse.json(
        { success: true, message: `${deletedCount} records deleted` },
        { headers },
      );
    },
  );
}
