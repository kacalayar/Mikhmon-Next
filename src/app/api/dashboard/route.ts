import { NextResponse } from "next/server";
import { withRouterClient } from "@/lib/session";

export async function GET(request: Request) {
  return withRouterClient(
    request,
    "readonly",
    "Failed to load dashboard",
    async ({ client, session, headers }) => {
      const [
        identity,
        resource,
        clock,
        routerboard,
        users,
        activeUsers,
        interfaces,
      ] = await Promise.all([
        client.getSystemIdentity(),
        client.getSystemResource(),
        client.write("/system/clock/print").then((r) => r[0] || {}),
        client.write("/system/routerboard/print").then((r) => r[0] || {}),
        client.getHotspotUsers(),
        client.getHotspotActive(),
        client
          .write<{ name: string }>("/interface/print")
          .then((r) => r.map((i) => i.name)),
      ]);

      return NextResponse.json(
        {
          success: true,
          routerId: session.id,
          data: {
            identity: identity.name,
            date: clock.date || "",
            time: clock.time || "",
            uptime: resource.uptime,
            boardName: resource["board-name"] || "",
            model: routerboard.model || "",
            version: resource.version,
            cpuLoad: resource["cpu-load"],
            freeMemory: resource["free-memory"],
            freeHdd: resource["free-hdd-space"],
            activeUsers: activeUsers.length,
            totalUsers: users.length,
            interfaces: interfaces || [],
            currency: session.currency || "Rp",
          },
        },
        { headers },
      );
    },
  );
}
