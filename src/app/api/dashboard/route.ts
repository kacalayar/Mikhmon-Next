import { NextResponse } from "next/server";
import { withRouterClient } from "@/lib/session";
import { getRouter } from "@/lib/router-config";
import { computeIncomeSummary } from "@/lib/mikhmon-scripts";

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
        routerCfg,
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
        getRouter(session.id).catch(() => null),
      ]);

      const clockDate = String(clock.date || "");
      const dateMatch = clockDate
        .trim()
        .toLowerCase()
        .match(/^([a-z]{3})\/\d{2}\/(\d{4})$/);
      const ownerFilter = dateMatch ? `${dateMatch[1]}${dateMatch[2]}` : "";

      let income = { today: 0, todayCount: 0, month: 0, monthCount: 0 };
      if (ownerFilter) {
        const salesScripts = await client
          .write<{ name?: string }>("/system/script/print", [
            `?owner=${ownerFilter}`,
          ])
          .catch(() => []);
        income = computeIncomeSummary(salesScripts, clockDate);
      }

      return NextResponse.json(
        {
          success: true,
          routerId: session.id,
          data: {
            identity: identity.name,
            hotspotName: routerCfg?.hotspotName || session.hotspotName || "",
            dnsName: routerCfg?.dnsName || "",
            date: clockDate,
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
            currency: routerCfg?.currency || session.currency || "Rp",
            income,
          },
        },
        { headers },
      );
    },
  );
}
