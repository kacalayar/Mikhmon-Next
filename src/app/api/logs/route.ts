import { NextRequest, NextResponse } from "next/server";
import { withRouterClient } from "@/lib/session";

export async function GET(request: NextRequest) {
  return withRouterClient(
    request,
    "readonly",
    "Failed to get logs",
    async ({ client, headers }) => {
      const logs = await client.write<{
        time?: string;
        message?: string;
        topics?: string;
      }>("/log/print");

      const hotspotLogs = logs.filter((log) => {
        const topics = log.topics || "";
        return topics.includes("hotspot") || topics.includes("info");
      });

      const formattedLogs = hotspotLogs
        .slice(-50)
        .reverse()
        .map((log) => {
          const message = log.message || "";
          const userMatch = message.match(/([^\s:]+)/);
          return {
            time: log.time || "",
            user: userMatch ? userMatch[1] : "",
            message,
          };
        });

      return NextResponse.json(
        { success: true, data: formattedLogs },
        { headers },
      );
    },
  );
}
