import { NextResponse } from "next/server";
import { withRouterClient } from "@/lib/session";

export async function POST(request: Request) {
  return withRouterClient(
    request,
    "sensitive",
    "Failed to reboot",
    async ({ client, headers }) => {
      await client.write("/system/reboot");
      return NextResponse.json(
        { success: true, message: "Router is rebooting" },
        { headers },
      );
    },
  );
}
