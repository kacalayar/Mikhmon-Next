import { NextRequest, NextResponse } from "next/server";
import { withRouterClient } from "@/lib/session";
import { inspectRouter } from "@/lib/setup-executor";

export async function GET(request: NextRequest) {
  return withRouterClient(
    request,
    "readonly",
    "Gagal menginspeksi router MikroTik",
    async ({ client, session, headers }) => {
      const result = await inspectRouter(client, session.host);
      return NextResponse.json({ success: true, data: result }, { headers });
    },
  );
}
