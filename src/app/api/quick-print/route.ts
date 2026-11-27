import { NextRequest, NextResponse } from "next/server";
import { withRouterClient } from "@/lib/session";
import {
  validateInput,
  idParamSchema,
  quickPrintSchema,
} from "@/lib/validations";

function formatBytes(bytes: string | number): string {
  const numBytes = typeof bytes === "string" ? parseInt(bytes) : bytes;
  if (!numBytes || numBytes === 0) return "-";
  const k = 1024;
  const sizes = ["B", "KB", "MB", "GB", "TB"];
  const i = Math.floor(Math.log(numBytes) / Math.log(k));
  return Math.round((numBytes / Math.pow(k, i)) * 100) / 100 + " " + sizes[i];
}

export async function GET(request: NextRequest) {
  return withRouterClient(
    request,
    "readonly",
    "Failed to get quick print packages",
    async ({ client, headers }) => {
      const scripts = await client.write("/system/script/print", [
        "?comment=QuickPrintMikhmon",
      ]);

      const packages = scripts.map((script) => {
        const s = script as Record<string, string>;
        const source = s.source || "";
        const parts = source.split("#");

        return {
          id: s[".id"],
          name: s.name,
          package: parts[1] || "-",
          server: parts[2] || "all",
          userMode: parts[3] || "vc",
          nameLength: parts[4] || "6",
          prefix: parts[5] || "",
          character: parts[6] || "num",
          profile: parts[7] || "-",
          timeLimit: parts[8] || "-",
          dataLimit: formatBytes(parts[9] || "0"),
          validity: parts[11] || "-",
          price: parts[12]?.split("_")[0] || "0",
          sellingPrice: parts[12]?.split("_")[1] || "0",
        };
      });

      return NextResponse.json({ success: true, data: packages }, { headers });
    },
  );
}

export async function POST(request: NextRequest) {
  return withRouterClient(
    request,
    "api",
    "Failed to create package",
    async ({ client, headers }) => {
      const body = await request.json();
      const validation = validateInput(quickPrintSchema, body);
      if (!validation.success) {
        return NextResponse.json(
          { success: false, error: validation.error },
          { status: 400, headers },
        );
      }

      const {
        name,
        server,
        userMode,
        nameLength,
        prefix,
        character,
        profile,
        timeLimit,
        dataLimit,
        dataUnit,
        comment,
      } = validation.data;

      const scriptName = `Quick_Print_${name.replace(/\s+/g, "-")}`;
      const calculatedDataLimit =
        dataLimit && dataUnit ? parseInt(dataLimit) * parseInt(dataUnit) : "";

      const scriptSource = `#${name}#${server}#${userMode}#${nameLength}#${prefix}#${character}#${profile}#${timeLimit || ""}#${calculatedDataLimit}#${comment || ""}#`;

      await client.write("/system/script/add", [
        `=name=${scriptName}`,
        `=source=${scriptSource}`,
        "=comment=QuickPrintMikhmon",
      ]);

      return NextResponse.json(
        { success: true, message: "Quick Print package created" },
        { headers },
      );
    },
  );
}

export async function DELETE(request: NextRequest) {
  return withRouterClient(
    request,
    "api",
    "Failed to delete package",
    async ({ client, headers }) => {
      const { searchParams } = new URL(request.url);
      const id = searchParams.get("id");

      const validation = validateInput(idParamSchema, id);
      if (!validation.success) {
        return NextResponse.json(
          { success: false, error: validation.error },
          { status: 400, headers },
        );
      }

      await client.write("/system/script/remove", [
        `=.id=${validation.data}`,
      ]);
      return NextResponse.json(
        { success: true, message: "Package deleted" },
        { headers },
      );
    },
  );
}
