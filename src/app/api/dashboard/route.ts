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
      const v6Match = clockDate
        .trim()
        .toLowerCase()
        .match(/^([a-z]{3})\/\d{2}\/(\d{4})$/);
      const v7Match = clockDate.trim().match(/^(\d{4})-(\d{2})-\d{2}$/);
      const months = [
        "jan",
        "feb",
        "mar",
        "apr",
        "may",
        "jun",
        "jul",
        "aug",
        "sep",
        "oct",
        "nov",
        "dec",
      ];
      const ownerFilter = v6Match
        ? `${v6Match[1]}${v6Match[2]}`
        : v7Match
          ? `${months[parseInt(v7Match[2], 10) - 1] || ""}${v7Match[1]}`
          : "";

      const liveReport = routerCfg?.liveReport !== false;
      let income = { today: 0, todayCount: 0, month: 0, monthCount: 0 };
      if (liveReport && ownerFilter) {
        const salesScripts = await client
          .write<{ name?: string }>("/system/script/print", [
            "?comment=mikhmon",
          ])
          .then((list) =>
            list.filter((s) => {
              const row = s as Record<string, string>;
              if (row.owner === ownerFilter) return true;
              if (v7Match && row.name) {
                return row.name.startsWith(`${v7Match[1]}-${v7Match[2]}-`);
              }
              return false;
            }),
          )
          .catch(() => []);
        income = computeIncomeSummary(salesScripts, clockDate);
      }

<<<<<<< HEAD
  try {
    const session = await getRouterSession();

    const [
      identity,
      resource,
      clock,
      routerboard,
      users,
      activeUsers,
      interfaces,
      hotspotServers,
      pppoeServers,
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
      client.write("/ip/hotspot/print").catch(() => []),
      client.write("/interface/pppoe-server/server/print").catch(() => []),
    ]);

    await client.disconnect();

    return NextResponse.json(
      {
        success: true,
        routerId: session?.id,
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
          currency: session?.currency || "Rp",
          hotspotServerCount: hotspotServers.length,
          pppoeServerCount: pppoeServers.length,
          isConfigured: hotspotServers.length > 0 || pppoeServers.length > 0,
=======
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
            autoReload: routerCfg?.autoReload ?? 10,
            liveReport,
            timezone: routerCfg?.timezone || "Asia/Jakarta",
            income,
          },
>>>>>>> a551c8b059027a09c62c6e8d6db87faa22df057a
        },
        { headers },
      );
    },
  );
}
