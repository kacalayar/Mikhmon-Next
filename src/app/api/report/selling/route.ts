import { NextRequest, NextResponse } from "next/server";
import { withRouterClient } from "@/lib/session";

export async function GET(request: NextRequest) {
  return withRouterClient(
    request,
    "readonly",
    "Failed to get sales report",
    async ({ client, headers }) => {
      const { searchParams } = new URL(request.url);
      const idhr = searchParams.get("idhr");
      const idbl = searchParams.get("idbl");

      let filter = ["?comment=mikhmon"];
      if (idhr) {
        filter = [`?source=${idhr}`];
      } else if (idbl) {
        filter = [`?owner=${idbl}`];
      }
      const scripts = await client.write("/system/script/print", filter);

      const sales = scripts.map((script) => {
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
      });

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

      const filter = idhr ? [`?source=${idhr}`] : [`?owner=${idbl}`];
      const scripts = await client.write("/system/script/print", filter);

      for (const script of scripts) {
        const scriptRecord = script as Record<string, string>;
        await client.write("/system/script/remove", [
          `=.id=${scriptRecord[".id"]}`,
        ]);
      }

      return NextResponse.json(
        { success: true, message: "Records deleted" },
        { headers },
      );
    },
  );
}
