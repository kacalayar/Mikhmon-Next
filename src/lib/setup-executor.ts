import { parseCidr } from "@/lib/network-utils";
import type { RouterOSClient } from "@/lib/routeros";
import type {
  InspectedInterface,
  RouterInspectionResult,
  SetupApplyResponse,
  SetupConfig,
  SetupStepResult,
  SetupStepSection,
  SetupStepStatus,
} from "@/types/setup";

type RawRosRecord = Record<string, string | undefined>;

function toBool(value: unknown): boolean {
  return value === true || value === "true" || value === "yes";
}

function formatBackupTimestamp(date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return (
    `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}-` +
    `${pad(date.getHours())}${pad(date.getMinutes())}${pad(date.getSeconds())}`
  );
}

function getErrorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  return String(error || "Unknown RouterOS error");
}

function isConnectionDropError(error: unknown): boolean {
  const msg = getErrorMessage(error).toLowerCase();
  return (
    msg.includes("timeout") ||
    msg.includes("socket") ||
    msg.includes("econnreset") ||
    msg.includes("closed") ||
    msg.includes("not connected")
  );
}

interface AddIfNotExistsOptions {
  printPath: string;
  addPath: string;
  exists: (rows: RawRosRecord[]) => boolean;
  params: string[];
  skipExisting: boolean;
  skipMessage: string;
  successMessage: string;
  cachedRows?: RawRosRecord[];
}

async function addIfNotExists(
  client: RouterOSClient,
  opts: AddIfNotExistsOptions,
): Promise<{ status: SetupStepStatus; message: string }> {
  const rows =
    opts.cachedRows ??
    (await client.write<RawRosRecord>(opts.printPath).catch(() => []));
  if (opts.exists(rows) && opts.skipExisting) {
    return { status: "skipped", message: opts.skipMessage };
  }
  await client.write(opts.addPath, opts.params);
  return { status: "success", message: opts.successMessage };
}

export async function inspectRouter(
  client: RouterOSClient,
  managementIp: string,
): Promise<RouterInspectionResult> {
  const [
    identityRows,
    resourceRows,
    ifaceRows,
    bridgeRows,
    bridgePortRows,
    ipRows,
    dhcpClientRows,
    pppoeClientRows,
    pppoeServerRows,
    hotspotRows,
    natRows,
  ] = await Promise.all([
    client.write<RawRosRecord>("/system/identity/print").catch(() => []),
    client.write<RawRosRecord>("/system/resource/print").catch(() => []),
    client.write<RawRosRecord>("/interface/print").catch(() => []),
    client.write<RawRosRecord>("/interface/bridge/print").catch(() => []),
    client.write<RawRosRecord>("/interface/bridge/port/print").catch(() => []),
    client.write<RawRosRecord>("/ip/address/print").catch(() => []),
    client.write<RawRosRecord>("/ip/dhcp-client/print").catch(() => []),
    client.write<RawRosRecord>("/interface/pppoe-client/print").catch(() => []),
    client
      .write<RawRosRecord>("/interface/pppoe-server/server/print")
      .catch(() => []),
    client.write<RawRosRecord>("/ip/hotspot/print").catch(() => []),
    client.write<RawRosRecord>("/ip/firewall/nat/print").catch(() => []),
  ]);

  const identity = identityRows[0]?.name || "MikroTik";
  const version = resourceRows[0]?.version || "7.0";
  const majorVersion: 6 | 7 = version.trim().startsWith("6.") ? 6 : 7;
  const boardName = resourceRows[0]?.["board-name"] || "RouterBoard";

  const interfaces: InspectedInterface[] = ifaceRows
    .filter((row) => Boolean(row.name))
    .map((row) => ({
      name: row.name || "",
      type: row.type || "ether",
      running: toBool(row.running),
      disabled: toBool(row.disabled),
      macAddress: row["mac-address"],
      comment: row.comment,
    }));

  const bridges = bridgeRows
    .filter((row) => Boolean(row.name))
    .map((br) => {
      const brName = br.name || "";
      const ports = bridgePortRows
        .filter((p) => p.bridge === brName && p.interface)
        .map((p) => p.interface as string);
      return { name: brName, ports };
    });

  const ipAddresses = ipRows
    .filter((row) => Boolean(row.address && row.interface))
    .map((row) => ({
      address: row.address || "",
      interface: row.interface || "",
      network: row.network,
    }));

  const cleanMgmtIp = managementIp.trim();
  const matchedIp = ipAddresses.find(
    (entry) => entry.address.split("/")[0] === cleanMgmtIp,
  );
  const managementInterface = matchedIp ? matchedIp.interface : null;

  const dhcpClients = dhcpClientRows
    .filter((row) => Boolean(row.interface))
    .map((row) => ({ interface: row.interface || "", status: row.status }));

  const pppoeClients = pppoeClientRows
    .filter((row) => Boolean(row.name))
    .map((row) => ({ name: row.name || "", interface: row.interface || "" }));

  const pppoeServers = pppoeServerRows
    .filter((row) => Boolean(row["service-name"] || row.interface))
    .map((row) => ({
      serviceName: row["service-name"] || "pppoe",
      interface: row.interface || "",
    }));

  const hotspotServers = hotspotRows
    .filter((row) => Boolean(row.name))
    .map((row) => ({
      name: row.name || "",
      interface: row.interface || "",
      addressPool: row["address-pool"] || "",
      profile: row.profile || "",
    }));

  const natRulesCount = natRows.filter(
    (r) =>
      r.chain === "srcnat" &&
      r.action === "masquerade" &&
      !toBool(r.disabled),
  ).length;

  const statusReasons: string[] = [];
  if (hotspotServers.length === 0) statusReasons.push("Belum ada Hotspot Server aktif");
  if (pppoeServers.length === 0) statusReasons.push("Belum ada PPPoE Server aktif");
  if (natRulesCount === 0) statusReasons.push("Belum ada rule Firewall NAT Masquerade");
  if (bridges.length === 0) statusReasons.push("Belum ada interface Bridge");

  let configurationStatus: "unconfigured" | "partial" | "configured" =
    "configured";
  if (hotspotServers.length === 0 && pppoeServers.length === 0) {
    configurationStatus = "unconfigured";
  } else if (natRulesCount === 0) {
    configurationStatus = "partial";
  }

  return {
    identity,
    version,
    majorVersion,
    boardName,
    managementIp: cleanMgmtIp,
    managementInterface,
    interfaces,
    bridges,
    ipAddresses,
    dhcpClients,
    pppoeClients,
    pppoeServers,
    hotspotServers,
    natRulesCount,
    configurationStatus,
    statusReasons,
  };
}

export async function executeSetupPlan(
  client: RouterOSClient,
  config: SetupConfig,
  inspection: RouterInspectionResult,
): Promise<SetupApplyResponse> {
  const steps: SetupStepResult[] = [];
  const skipExisting = config.options.skipExisting;
  let backupName: string | undefined;

  const recordStep = (
    id: string,
    section: SetupStepSection,
    label: string,
    status: SetupStepStatus,
    message: string,
    commandPreview?: string,
  ) => {
    steps.push({ id, section, label, status, message, commandPreview });
  };

  const runStep = async (
    id: string,
    section: SetupStepSection,
    label: string,
    commandPreview: string,
    fn: () => Promise<{ status: SetupStepStatus; message: string }>,
  ) => {
    try {
      const outcome = await fn();
      recordStep(id, section, label, outcome.status, outcome.message, commandPreview);
    } catch (error) {
      recordStep(id, section, label, "failed", getErrorMessage(error), commandPreview);
    }
  };

  // 1. Pre-Setup Backup
  if (config.options.createBackupBeforeApply) {
    const candidateBackup = `mikhmon-pre-setup-${formatBackupTimestamp()}`;
    await runStep(
      "backup-save",
      "backup",
      "Backup Konfigurasi Router",
      `/system backup save name="${candidateBackup}"`,
      async () => {
        await client.write("/system/backup/save", [`=name=${candidateBackup}`]);
        backupName = candidateBackup;
        return {
          status: "success",
          message: `Backup tersimpan sebagai ${candidateBackup}.backup`,
        };
      },
    );
  }

  // 2. System Identity, Clock, DNS & NTP
  if (config.system.enabled) {
    if (config.system.identity.trim()) {
      const identity = config.system.identity.trim();
      await runStep(
        "system-identity",
        "system",
        "Set System Identity",
        `/system identity set name="${identity}"`,
        async () => {
          await client.write("/system/identity/set", [`=name=${identity}`]);
          return { status: "success", message: `Identity diubah ke "${identity}"` };
        },
      );
    }

    if (config.system.timezone.trim()) {
      const tz = config.system.timezone.trim();
      await runStep(
        "system-timezone",
        "system",
        "Set Timezone",
        `/system clock set time-zone-name="${tz}"`,
        async () => {
          await client.write("/system/clock/set", [`=time-zone-name=${tz}`]);
          return { status: "success", message: `Timezone diatur ke ${tz}` };
        },
      );
    }

    if (config.system.dnsServers.trim()) {
      const dnsServers = config.system.dnsServers
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean)
        .join(",");
      const allowRemote = config.system.allowRemoteRequests ? "yes" : "no";
      await runStep(
        "system-dns",
        "system",
        "Konfigurasi DNS",
        `/ip dns set servers="${dnsServers}" allow-remote-requests=${allowRemote}`,
        async () => {
          await client.write("/ip/dns/set", [
            `=servers=${dnsServers}`,
            `=allow-remote-requests=${allowRemote}`,
          ]);
          return { status: "success", message: `DNS servers diatur ke ${dnsServers}` };
        },
      );
    }

    if (config.system.enableNtp && config.system.ntpServers.trim()) {
      const primaryNtp = config.system.ntpServers.split(",")[0].trim();
      await runStep(
        "system-ntp",
        "system",
        "Konfigurasi NTP Client",
        inspection.majorVersion >= 7
          ? `/system ntp client set enabled=yes && /system ntp client servers add address="${primaryNtp}"`
          : `/system ntp client set enabled=yes server-dns-names="${primaryNtp}"`,
        async () => {
          try {
            if (inspection.majorVersion >= 7) {
              await client.write("/system/ntp/client/set", ["=enabled=yes"]);
              return await addIfNotExists(client, {
                printPath: "/system/ntp/client/servers/print",
                addPath: "/system/ntp/client/servers/add",
                exists: (rows) => rows.some((s) => s.address === primaryNtp),
                params: [`=address=${primaryNtp}`],
                skipExisting,
                skipMessage: `NTP server ${primaryNtp} sudah ada`,
                successMessage: `NTP client diaktifkan (${primaryNtp})`,
              });
            }
            await client.write("/system/ntp/client/set", [
              "=enabled=yes",
              `=server-dns-names=${primaryNtp}`,
            ]);
            return { status: "success", message: `NTP client diaktifkan (${primaryNtp})` };
          } catch (err) {
            return {
              status: "warning",
              message: `NTP dilewati (paket NTP mungkin tidak terpasang): ${getErrorMessage(err)}`,
            };
          }
        },
      );
    }
  }

  // 3. Create Bridges
  if (config.bridge.enabled && config.bridge.bridges.length > 0) {
    const existingBridges = await client
      .write<RawRosRecord>("/interface/bridge/print")
      .catch(() => []);

    for (const br of config.bridge.bridges) {
      const params = [`=name=${br.name}`];
      if (br.comment?.trim()) params.push(`=comment=${br.comment.trim()}`);

      await runStep(
        `bridge-create-${br.name}`,
        "bridge",
        `Buat Bridge ${br.name}`,
        `/interface bridge add name="${br.name}"`,
        () =>
          addIfNotExists(client, {
            printPath: "/interface/bridge/print",
            addPath: "/interface/bridge/add",
            cachedRows: existingBridges,
            exists: (rows) => rows.some((b) => b.name === br.name),
            params,
            skipExisting,
            skipMessage: `Bridge "${br.name}" sudah ada`,
            successMessage: `Bridge "${br.name}" berhasil dibuat`,
          }),
      );
    }
  }

  // 4. WAN & NAT Masquerade
  if (config.wan.enabled) {
    if (config.wan.mode === "dhcp") {
      await runStep(
        "wan-dhcp",
        "wan",
        `WAN DHCP Client (${config.wan.interface})`,
        `/ip dhcp-client add interface="${config.wan.interface}" disabled=no`,
        () =>
          addIfNotExists(client, {
            printPath: "/ip/dhcp-client/print",
            addPath: "/ip/dhcp-client/add",
            exists: (rows) => rows.some((d) => d.interface === config.wan.interface),
            params: [
              `=interface=${config.wan.interface}`,
              `=use-peer-dns=${config.wan.usePeerDns ? "yes" : "no"}`,
              `=add-default-route=${config.wan.addDefaultRoute ? "yes" : "no"}`,
              "=disabled=no",
            ],
            skipExisting,
            skipMessage: `DHCP Client pada ${config.wan.interface} sudah ada`,
            successMessage: `DHCP Client aktif di ${config.wan.interface}`,
          }),
      );
    } else if (config.wan.mode === "pppoe-client") {
      const params = [
        `=name=${config.wan.pppoeName}`,
        `=interface=${config.wan.interface}`,
        `=user=${config.wan.pppoeUsername}`,
        `=password=${config.wan.pppoePassword}`,
        `=use-peer-dns=${config.wan.usePeerDns ? "yes" : "no"}`,
        `=add-default-route=${config.wan.addDefaultRoute ? "yes" : "no"}`,
        "=disabled=no",
      ];
      if (config.wan.pppoeServiceName?.trim()) {
        params.push(`=service-name=${config.wan.pppoeServiceName.trim()}`);
      }

      await runStep(
        "wan-pppoe-client",
        "wan",
        `WAN PPPoE Client (${config.wan.pppoeName})`,
        `/interface pppoe-client add name="${config.wan.pppoeName}" interface="${config.wan.interface}"`,
        () =>
          addIfNotExists(client, {
            printPath: "/interface/pppoe-client/print",
            addPath: "/interface/pppoe-client/add",
            exists: (rows) => rows.some((p) => p.name === config.wan.pppoeName),
            params,
            skipExisting,
            skipMessage: `PPPoE Client "${config.wan.pppoeName}" sudah ada`,
            successMessage: `PPPoE Client "${config.wan.pppoeName}" dibuat di ${config.wan.interface}`,
          }),
      );
    } else if (config.wan.mode === "static-p2p" && config.wan.address) {
      const wanAddr = config.wan.address.trim();
      await runStep(
        "wan-static-ip",
        "wan",
        `WAN Static IP (${wanAddr})`,
        `/ip address add address="${wanAddr}" interface="${config.wan.interface}"`,
        () =>
          addIfNotExists(client, {
            printPath: "/ip/address/print",
            addPath: "/ip/address/add",
            exists: (rows) =>
              rows.some(
                (ip) => ip.address === wanAddr && ip.interface === config.wan.interface,
              ),
            params: [
              `=address=${wanAddr}`,
              `=interface=${config.wan.interface}`,
              "=comment=WAN Static P2P",
            ],
            skipExisting,
            skipMessage: `IP ${wanAddr} sudah terpasang di ${config.wan.interface}`,
            successMessage: `IP ${wanAddr} ditambahkan ke ${config.wan.interface}`,
          }),
      );

      if (config.wan.addDefaultRoute && config.wan.gateway?.trim()) {
        const gw = config.wan.gateway.trim();
        await runStep(
          "wan-static-route",
          "wan",
          `Default Route (${gw})`,
          `/ip route add dst-address=0.0.0.0/0 gateway="${gw}"`,
          () =>
            addIfNotExists(client, {
              printPath: "/ip/route/print",
              addPath: "/ip/route/add",
              exists: (rows) =>
                rows.some((r) => r["dst-address"] === "0.0.0.0/0" && r.gateway === gw),
              params: [
                "=dst-address=0.0.0.0/0",
                `=gateway=${gw}`,
                "=comment=Default Route WAN",
              ],
              skipExisting,
              skipMessage: `Default route ke ${gw} sudah ada`,
              successMessage: `Default route 0.0.0.0/0 via ${gw} ditambahkan`,
            }),
        );
      }
    }

    if (config.wan.enableNatMasquerade) {
      const outIface =
        config.wan.mode === "pppoe-client"
          ? config.wan.pppoeName
          : config.wan.interface;
      await runStep(
        "wan-nat",
        "wan",
        `Firewall NAT Masquerade (${outIface})`,
        `/ip firewall nat add chain=srcnat out-interface="${outIface}" action=masquerade`,
        () =>
          addIfNotExists(client, {
            printPath: "/ip/firewall/nat/print",
            addPath: "/ip/firewall/nat/add",
            exists: (rows) =>
              rows.some(
                (r) =>
                  r.chain === "srcnat" &&
                  r.action === "masquerade" &&
                  r["out-interface"] === outIface,
              ),
            params: [
              "=chain=srcnat",
              `=out-interface=${outIface}`,
              "=action=masquerade",
              "=comment=Mikhmon Easy Setup NAT",
            ],
            skipExisting,
            skipMessage: `Rule NAT Masquerade untuk ${outIface} sudah ada`,
            successMessage: `NAT Masquerade aktif pada ${outIface}`,
          }),
      );
    }
  }

  // 5. P2P Static (/30) Downlinks
  if (config.p2p.enabled && config.p2p.links.length > 0) {
    const existingIps = await client
      .write<RawRosRecord>("/ip/address/print")
      .catch(() => []);
    const existingRoutes = await client
      .write<RawRosRecord>("/ip/route/print")
      .catch(() => []);

    for (const link of config.p2p.links) {
      await runStep(
        `p2p-ip-${link.name}`,
        "p2p",
        `P2P IP ${link.name} (${link.address})`,
        `/ip address add address="${link.address}" interface="${link.interface}"`,
        () =>
          addIfNotExists(client, {
            printPath: "/ip/address/print",
            addPath: "/ip/address/add",
            cachedRows: existingIps,
            exists: (rows) =>
              rows.some(
                (ip) => ip.address === link.address && ip.interface === link.interface,
              ),
            params: [
              `=address=${link.address}`,
              `=interface=${link.interface}`,
              `=comment=${link.comment?.trim() || `P2P ${link.name}`}`,
            ],
            skipExisting,
            skipMessage: `IP ${link.address} sudah ada di ${link.interface}`,
            successMessage: `IP P2P ${link.address} ditambahkan ke ${link.interface}`,
          }),
      );

      if (link.remoteNetwork?.trim() && link.gateway?.trim()) {
        const dst = link.remoteNetwork.trim();
        const gw = link.gateway.trim();
        await runStep(
          `p2p-route-${link.name}`,
          "p2p",
          `P2P Static Route ${dst}`,
          `/ip route add dst-address="${dst}" gateway="${gw}"`,
          () =>
            addIfNotExists(client, {
              printPath: "/ip/route/print",
              addPath: "/ip/route/add",
              cachedRows: existingRoutes,
              exists: (rows) =>
                rows.some((r) => r["dst-address"] === dst && r.gateway === gw),
              params: [
                `=dst-address=${dst}`,
                `=gateway=${gw}`,
                `=comment=Route ${link.name}`,
              ],
              skipExisting,
              skipMessage: `Route ${dst} via ${gw} sudah ada`,
              successMessage: `Route ${dst} via ${gw} ditambahkan`,
            }),
        );
      }
    }
  }

  // 6. Hotspot Voucher Stack
  if (config.hotspot.enabled) {
    const hs = config.hotspot;
    const parsed = parseCidr(hs.addressCidr);
    const gatewayIp = parsed ? parsed.ip : hs.addressCidr.split("/")[0];
    const networkCidr = parsed ? parsed.networkCidr : hs.addressCidr;
    const dnsList =
      config.system.dnsServers
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean)
        .join(",") || "8.8.8.8,1.1.1.1";

    await runStep(
      "hotspot-ip",
      "hotspot",
      `Gateway IP Hotspot (${hs.addressCidr})`,
      `/ip address add address="${hs.addressCidr}" interface="${hs.interface}"`,
      () =>
        addIfNotExists(client, {
          printPath: "/ip/address/print",
          addPath: "/ip/address/add",
          exists: (rows) =>
            rows.some((ip) => ip.address === hs.addressCidr && ip.interface === hs.interface),
          params: [
            `=address=${hs.addressCidr}`,
            `=interface=${hs.interface}`,
            "=comment=Gateway Hotspot",
          ],
          skipExisting,
          skipMessage: `IP ${hs.addressCidr} sudah ada di ${hs.interface}`,
          successMessage: `Gateway ${hs.addressCidr} dipasang pada ${hs.interface}`,
        }),
    );

    await runStep(
      "hotspot-pool",
      "hotspot",
      `IP Pool Hotspot (${hs.poolName})`,
      `/ip pool add name="${hs.poolName}" ranges="${hs.poolRange}"`,
      () =>
        addIfNotExists(client, {
          printPath: "/ip/pool/print",
          addPath: "/ip/pool/add",
          exists: (rows) => rows.some((p) => p.name === hs.poolName),
          params: [`=name=${hs.poolName}`, `=ranges=${hs.poolRange}`],
          skipExisting,
          skipMessage: `IP Pool "${hs.poolName}" sudah ada`,
          successMessage: `Pool "${hs.poolName}" (${hs.poolRange}) dibuat`,
        }),
    );

    if (hs.setupDhcpServer) {
      const dhcpName = `dhcp-${hs.serverName}`;
      await runStep(
        "hotspot-dhcp-server",
        "hotspot",
        `DHCP Server Hotspot (${dhcpName})`,
        `/ip dhcp-server add name="${dhcpName}" interface="${hs.interface}" address-pool="${hs.poolName}"`,
        () =>
          addIfNotExists(client, {
            printPath: "/ip/dhcp-server/print",
            addPath: "/ip/dhcp-server/add",
            exists: (rows) =>
              rows.some((s) => s.name === dhcpName || s.interface === hs.interface),
            params: [
              `=name=${dhcpName}`,
              `=interface=${hs.interface}`,
              `=address-pool=${hs.poolName}`,
              `=lease-time=${hs.dhcpLeaseTime || "1h"}`,
              "=disabled=no",
            ],
            skipExisting,
            skipMessage: `DHCP Server pada ${hs.interface} sudah ada`,
            successMessage: `DHCP Server "${dhcpName}" aktif di ${hs.interface}`,
          }),
      );

      await runStep(
        "hotspot-dhcp-network",
        "hotspot",
        `DHCP Network (${networkCidr})`,
        `/ip dhcp-server network add address="${networkCidr}" gateway="${gatewayIp}"`,
        () =>
          addIfNotExists(client, {
            printPath: "/ip/dhcp-server/network/print",
            addPath: "/ip/dhcp-server/network/add",
            exists: (rows) => rows.some((n) => n.address === networkCidr),
            params: [
              `=address=${networkCidr}`,
              `=gateway=${gatewayIp}`,
              `=dns-server=${dnsList}`,
              "=comment=Hotspot Network",
            ],
            skipExisting,
            skipMessage: `DHCP Network ${networkCidr} sudah ada`,
            successMessage: `DHCP Network ${networkCidr} (gw ${gatewayIp}) ditambahkan`,
          }),
      );
    }

    await runStep(
      "hotspot-profile",
      "hotspot",
      `Hotspot Server Profile (${hs.profileName})`,
      `/ip hotspot profile add name="${hs.profileName}" hotspot-address="${gatewayIp}" dns-name="${hs.dnsName}"`,
      () =>
        addIfNotExists(client, {
          printPath: "/ip/hotspot/profile/print",
          addPath: "/ip/hotspot/profile/add",
          exists: (rows) => rows.some((p) => p.name === hs.profileName),
          params: [
            `=name=${hs.profileName}`,
            `=hotspot-address=${gatewayIp}`,
            `=dns-name=${hs.dnsName}`,
            `=html-directory=${hs.htmlDirectory || "hotspot"}`,
            `=login-by=${hs.loginBy || "http-chap,http-pap,cookie,mac-cookie"}`,
          ],
          skipExisting,
          skipMessage: `Hotspot profile "${hs.profileName}" sudah ada`,
          successMessage: `Hotspot Server Profile "${hs.profileName}" dibuat`,
        }),
    );

    await runStep(
      "hotspot-server",
      "hotspot",
      `Hotspot Server (${hs.serverName})`,
      `/ip hotspot add name="${hs.serverName}" interface="${hs.interface}" address-pool="${hs.poolName}"`,
      () =>
        addIfNotExists(client, {
          printPath: "/ip/hotspot/print",
          addPath: "/ip/hotspot/add",
          exists: (rows) =>
            rows.some((s) => s.name === hs.serverName || s.interface === hs.interface),
          params: [
            `=name=${hs.serverName}`,
            `=interface=${hs.interface}`,
            `=address-pool=${hs.poolName}`,
            `=profile=${hs.profileName}`,
            "=disabled=no",
          ],
          skipExisting,
          skipMessage: `Hotspot Server "${hs.serverName}" / interface ${hs.interface} sudah ada`,
          successMessage: `Hotspot Server "${hs.serverName}" aktif di ${hs.interface}`,
        }),
    );

    if (hs.defaultUserProfiles.length > 0) {
      const existingUserProfiles = await client
        .getHotspotUserProfiles()
        .catch(() => []);

      for (const up of hs.defaultUserProfiles) {
        await runStep(
          `hotspot-user-profile-${up.name}`,
          "hotspot",
          `User Profile Voucher (${up.name})`,
          `/ip hotspot user profile add name="${up.name}"`,
          async () => {
            if (existingUserProfiles.some((p) => p.name === up.name) && skipExisting) {
              return { status: "skipped", message: `User Profile "${up.name}" sudah ada` };
            }
            await client.addHotspotUserProfile({
              name: up.name,
              "shared-users": up.sharedUsers || "1",
              ...(up.rateLimit?.trim() ? { "rate-limit": up.rateLimit.trim() } : {}),
              ...(up.sessionTimeout?.trim()
                ? { "session-timeout": up.sessionTimeout.trim() }
                : {}),
            });
            return {
              status: "success",
              message: `User Profile "${up.name}" berhasil dibuat`,
            };
          },
        );
      }
    }
  }

  // 7. PPPoE Server Stack
  if (config.pppoeServer.enabled) {
    const ppp = config.pppoeServer;
    const pppDns =
      ppp.dnsServers
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean)
        .join(",") || "8.8.8.8,1.1.1.1";

    await runStep(
      "pppoe-pool",
      "pppoe",
      `IP Pool PPPoE (${ppp.poolName})`,
      `/ip pool add name="${ppp.poolName}" ranges="${ppp.poolRange}"`,
      () =>
        addIfNotExists(client, {
          printPath: "/ip/pool/print",
          addPath: "/ip/pool/add",
          exists: (rows) => rows.some((p) => p.name === ppp.poolName),
          params: [`=name=${ppp.poolName}`, `=ranges=${ppp.poolRange}`],
          skipExisting,
          skipMessage: `IP Pool "${ppp.poolName}" sudah ada`,
          successMessage: `Pool PPPoE "${ppp.poolName}" (${ppp.poolRange}) dibuat`,
        }),
    );

    const existingPppProfiles = await client.getPppProfiles().catch(() => []);

    const createPppProfile = (
      name: string,
      rateLimit?: string,
      comment?: string,
    ) => {
      const params = [
        `=name=${name}`,
        `=local-address=${ppp.localAddress}`,
        `=remote-address=${ppp.poolName}`,
        `=dns-server=${pppDns}`,
        "=only-one=yes",
      ];
      if (rateLimit?.trim()) params.push(`=rate-limit=${rateLimit.trim()}`);
      if (comment?.trim()) params.push(`=comment=${comment.trim()}`);
      return params;
    };

    await runStep(
      "pppoe-default-profile",
      "pppoe",
      `Default PPP Profile (${ppp.defaultProfileName})`,
      `/ppp profile add name="${ppp.defaultProfileName}" local-address="${ppp.localAddress}" remote-address="${ppp.poolName}"`,
      async () => {
        if (
          existingPppProfiles.some((p) => p.name === ppp.defaultProfileName) &&
          skipExisting
        ) {
          return {
            status: "skipped",
            message: `PPP Profile "${ppp.defaultProfileName}" sudah ada`,
          };
        }
        await client.write("/ppp/profile/add", createPppProfile(ppp.defaultProfileName));
        return {
          status: "success",
          message: `PPP Profile "${ppp.defaultProfileName}" dibuat`,
        };
      },
    );

    for (const prof of ppp.profiles) {
      await runStep(
        `pppoe-profile-${prof.name}`,
        "pppoe",
        `Profil Paket PPPoE (${prof.name})`,
        `/ppp profile add name="${prof.name}" rate-limit="${prof.rateLimit || ""}"`,
        async () => {
          if (existingPppProfiles.some((p) => p.name === prof.name) && skipExisting) {
            return { status: "skipped", message: `PPP Profile "${prof.name}" sudah ada` };
          }
          await client.write(
            "/ppp/profile/add",
            createPppProfile(prof.name, prof.rateLimit, prof.comment),
          );
          return {
            status: "success",
            message: `Profil paket "${prof.name}" (${prof.rateLimit || "unlimited"}) dibuat`,
          };
        },
      );
    }

    await runStep(
      "pppoe-server",
      "pppoe",
      `PPPoE Server (${ppp.serviceName})`,
      `/interface pppoe-server server add service-name="${ppp.serviceName}" interface="${ppp.interface}"`,
      () =>
        addIfNotExists(client, {
          printPath: "/interface/pppoe-server/server/print",
          addPath: "/interface/pppoe-server/server/add",
          exists: (rows) =>
            rows.some(
              (s) => s["service-name"] === ppp.serviceName || s.interface === ppp.interface,
            ),
          params: [
            `=service-name=${ppp.serviceName}`,
            `=interface=${ppp.interface}`,
            `=default-profile=${ppp.defaultProfileName}`,
            `=one-session-per-host=${ppp.oneSessionPerHost ? "yes" : "no"}`,
            "=disabled=no",
          ],
          skipExisting,
          skipMessage: `PPPoE Server "${ppp.serviceName}" / interface ${ppp.interface} sudah ada`,
          successMessage: `PPPoE Server "${ppp.serviceName}" aktif di ${ppp.interface}`,
        }),
    );
  }

  // 8. Bridge Ports Assignment (Executed VERY LAST, management port last of all)
  if (config.bridge.enabled && config.bridge.bridges.length > 0) {
    const existingBridgePorts = await client
      .write<RawRosRecord>("/interface/bridge/port/print")
      .catch(() => []);

    const assignments: { bridge: string; port: string; isMgmt: boolean }[] = [];
    for (const br of config.bridge.bridges) {
      for (const port of br.ports) {
        assignments.push({
          bridge: br.name,
          port,
          isMgmt:
            inspection.managementInterface !== null &&
            port === inspection.managementInterface,
        });
      }
    }

    assignments.sort((a, b) => Number(a.isMgmt) - Number(b.isMgmt));

    for (const item of assignments) {
      const cmdPreview = `/interface bridge port add bridge="${item.bridge}" interface="${item.port}"`;
      try {
        const outcome = await addIfNotExists(client, {
          printPath: "/interface/bridge/port/print",
          addPath: "/interface/bridge/port/add",
          cachedRows: existingBridgePorts,
          exists: (rows) => rows.some((p) => p.interface === item.port),
          params: [`=bridge=${item.bridge}`, `=interface=${item.port}`],
          skipExisting,
          skipMessage: `Port "${item.port}" sudah terpasang ke bridge`,
          successMessage: `Port "${item.port}" digabungkan ke ${item.bridge}`,
        });
        recordStep(
          `bridge-port-${item.bridge}-${item.port}`,
          "bridge",
          `Port ${item.port} -> ${item.bridge}`,
          outcome.status,
          outcome.message,
          cmdPreview,
        );
      } catch (error) {
        if (item.isMgmt && isConnectionDropError(error)) {
          recordStep(
            `bridge-port-${item.bridge}-${item.port}`,
            "bridge",
            `Port ${item.port} -> ${item.bridge}`,
            "warning",
            `Port manajemen "${item.port}" kemungkinan sudah masuk ke ${item.bridge} dan menyebabkan koneksi API terputus sesaat.`,
            cmdPreview,
          );
        } else {
          recordStep(
            `bridge-port-${item.bridge}-${item.port}`,
            "bridge",
            `Port ${item.port} -> ${item.bridge}`,
            "failed",
            getErrorMessage(error),
            cmdPreview,
          );
        }
      }
    }
  }

  return {
    backupName,
    steps,
    summary: {
      total: steps.length,
      success: steps.filter((s) => s.status === "success").length,
      skipped: steps.filter((s) => s.status === "skipped").length,
      warning: steps.filter((s) => s.status === "warning").length,
      failed: steps.filter((s) => s.status === "failed").length,
    },
  };
}
