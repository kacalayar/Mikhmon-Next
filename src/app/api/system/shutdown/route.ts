import { NextResponse } from "next/server";
import { withRouterClient } from "@/lib/session";

export async function POST(request: Request) {
  return withRouterClient(
    request,
    "sensitive",
    "Failed to shutdown",
    async ({ client, headers }) => {
      await client.write("/system/shutdown");
      return NextResponse.json(
        { success: true, message: "Router is shutting down" },
        { headers },
      );
    },
  );
}
