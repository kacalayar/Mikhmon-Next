import { NextRequest, NextResponse } from "next/server";
import { withRouterClient } from "@/lib/session";

export async function GET(request: NextRequest) {
  return withRouterClient(
    request,
    "readonly",
    "Failed to get DHCP leases",
    async ({ client, headers }) => {
      const leases = await client.write("/ip/dhcp-server/lease/print");
      return NextResponse.json(
        { success: true, data: leases || [] },
        { headers },
      );
    },
  );
}
