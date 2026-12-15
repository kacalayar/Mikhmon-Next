import { NextRequest, NextResponse } from "next/server";
import { withRouterClient } from "@/lib/session";

export async function GET(request: NextRequest) {
  return withRouterClient(
    request,
    "readonly",
    "Failed to get traffic data",
    async ({ client, headers }) => {
      const { searchParams } = new URL(request.url);
      const iface = searchParams.get("interface") || "ether1";

      const traffic = await client.write<{
        "tx-bits-per-second": string;
        "rx-bits-per-second": string;
      }>("/interface/monitor-traffic", [`=interface=${iface}`, "=once="]);

      const data = traffic[0] || {};
      const tx = parseInt(data["tx-bits-per-second"] || "0") || 0;
      const rx = parseInt(data["rx-bits-per-second"] || "0") || 0;

      return NextResponse.json(
        {
          success: true,
          tx,
          rx,
          data: { tx, rx, timestamp: Date.now() },
        },
        { headers },
      );
    },
  );
}
