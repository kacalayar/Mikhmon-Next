import { NextRequest, NextResponse } from "next/server";
import { withRouterClient } from "@/lib/session";

export async function GET(request: NextRequest) {
  return withRouterClient(
    request,
    "readonly",
    "Failed to get interfaces",
    async ({ client, headers }) => {
      const interfaces = await client.write("/interface/print");
      return NextResponse.json(
        { success: true, data: interfaces || [] },
        { headers },
      );
    },
  );
}
