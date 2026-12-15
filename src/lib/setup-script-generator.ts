import { escapeRouterOSValue, parseCidr } from "@/lib/network-utils";
import type { SetupConfig } from "@/types/setup";

export function generateRouterOSScript(
  config: SetupConfig,
  majorVersion: 6 | 7 = 7,
): string {
  const lines: string[] = [];
  const q = escapeRouterOSValue;

  lines.push(`# =====================================================`);
  lines.push(`# Mikhmon Next - MikroTik Easy Setup Script`);
  lines.push(`# Target RouterOS : v${majorVersion}`);
  lines.push(`# Generated       : ${new Date().toISOString()}`);
  lines.push(`# =====================================================`);
  lines.push("");

  if (config.options.createBackupBeforeApply) {
    lines.push(`# 0. Pre-Setup Backup`);
    lines.push(`/system backup save name="mikhmon-pre-setup"`);
    lines.push("");
  }

  if (config.system.enabled) {
    lines.push(`# 1. System Identity, Clock, DNS & NTP`);
    if (config.system.identity.trim()) {
      lines.push(`/system identity set name=${q(config.system.identity)}`);
    }
    if (config.system.timezone.trim()) {
      lines.push(`/system clock set time-zone-name=${q(config.system.timezone)}`);
    }
    if (config.system.dnsServers.trim()) {
      lines.push(
        `/ip dns set servers=${q(config.system.dnsServers)} allow-remote-requests=${
          config.system.allowRemoteRequests ? "yes" : "no"
        }`,
      );
    }
    if (config.system.enableNtp && config.system.ntpServers.trim()) {
      const ntpPrimary = config.system.ntpServers.split(",")[0].trim();
      if (majorVersion >= 7) {
        lines.push(`/system ntp client set enabled=yes`);
        lines.push(`/system ntp client servers add address=${q(ntpPrimary)}`);
      } else {
        lines.push(
          `/system ntp client set enabled=yes server-dns-names=${q(config.system.ntpServers)}`,
        );
      }
    }
    lines.push("");
  }

  if (config.bridge.enabled && config.bridge.bridges.length > 0) {
    lines.push(`# 2. Bridge Interfaces`);
    for (const br of config.bridge.bridges) {
      const commentPart = br.comment ? ` comment=${q(br.comment)}` : "";
      lines.push(`/interface bridge add name=${q(br.name)}${commentPart}`);
    }
    lines.push("");
  }

  if (config.wan.enabled) {
    lines.push(`# 3. WAN & Firewall NAT`);
    if (config.wan.mode === "dhcp") {
      lines.push(
        `/ip dhcp-client add interface=${q(config.wan.interface)} disabled=no use-peer-dns=${
          config.wan.usePeerDns ? "yes" : "no"
        } add-default-route=${config.wan.addDefaultRoute ? "yes" : "no"}`,
      );
    } else if (config.wan.mode === "pppoe-client") {
      const svcPart = config.wan.pppoeServiceName?.trim()
        ? ` service-name=${q(config.wan.pppoeServiceName)}`
        : "";
      lines.push(
        `/interface pppoe-client add name=${q(config.wan.pppoeName)} interface=${q(
          config.wan.interface,
        )} user=${q(config.wan.pppoeUsername)} password=${q(
          config.wan.pppoePassword || "***",
        )}${svcPart} use-peer-dns=${
          config.wan.usePeerDns ? "yes" : "no"
        } add-default-route=${
          config.wan.addDefaultRoute ? "yes" : "no"
        } disabled=no`,
      );
    } else if (config.wan.mode === "static-p2p" && config.wan.address) {
      lines.push(
        `/ip address add address=${q(config.wan.address)} interface=${q(
          config.wan.interface,
        )} comment="WAN Static P2P"`,
      );
      if (config.wan.addDefaultRoute && config.wan.gateway) {
        lines.push(
          `/ip route add dst-address=0.0.0.0/0 gateway=${q(
            config.wan.gateway,
          )} comment="Default Route WAN"`,
        );
      }
    }

    if (config.wan.enableNatMasquerade) {
      const outIface =
        config.wan.mode === "pppoe-client"
          ? config.wan.pppoeName
          : config.wan.interface;
      lines.push(
        `/ip firewall nat add chain=srcnat out-interface=${q(
          outIface,
        )} action=masquerade comment="Mikhmon Easy Setup NAT"`,
      );
    }
    lines.push("");
  }

  if (config.p2p.enabled && config.p2p.links.length > 0) {
    lines.push(`# 4. P2P Static (/30) Downlinks`);
    for (const link of config.p2p.links) {
      const comment = link.comment?.trim() || `P2P ${link.name}`;
      lines.push(
        `/ip address add address=${q(link.address)} interface=${q(
          link.interface,
        )} comment=${q(comment)}`,
      );
      if (link.remoteNetwork?.trim() && link.gateway?.trim()) {
        lines.push(
          `/ip route add dst-address=${q(link.remoteNetwork)} gateway=${q(
            link.gateway,
          )} comment=${q(`Route ${link.name}`)}`,
        );
      }
    }
    lines.push("");
  }

  if (config.hotspot.enabled) {
    const parsed = parseCidr(config.hotspot.addressCidr);
    const gatewayIp = parsed ? parsed.ip : config.hotspot.addressCidr.split("/")[0];
    const networkCidr = parsed ? parsed.networkCidr : config.hotspot.addressCidr;
    const dnsList = config.system.dnsServers.trim() || "8.8.8.8,1.1.1.1";

    lines.push(`# 5. Hotspot Voucher Stack`);
    lines.push(
      `/ip address add address=${q(config.hotspot.addressCidr)} interface=${q(
        config.hotspot.interface,
      )} comment="Gateway Hotspot"`,
    );
    lines.push(
      `/ip pool add name=${q(config.hotspot.poolName)} ranges=${q(
        config.hotspot.poolRange,
      )}`,
    );

    if (config.hotspot.setupDhcpServer) {
      lines.push(
        `/ip dhcp-server add name=${q(`dhcp-${config.hotspot.serverName}`)} interface=${q(
          config.hotspot.interface,
        )} address-pool=${q(config.hotspot.poolName)} lease-time=${q(
          config.hotspot.dhcpLeaseTime || "1h",
        )} disabled=no`,
      );
      lines.push(
        `/ip dhcp-server network add address=${q(networkCidr)} gateway=${q(
          gatewayIp,
        )} dns-server=${q(dnsList)} comment="Hotspot Network"`,
      );
    }

    lines.push(
      `/ip hotspot profile add name=${q(
        config.hotspot.profileName,
      )} hotspot-address=${q(gatewayIp)} dns-name=${q(
        config.hotspot.dnsName,
      )} html-directory=${q(config.hotspot.htmlDirectory)} login-by=${q(
        config.hotspot.loginBy,
      )}`,
    );
    lines.push(
      `/ip hotspot add name=${q(config.hotspot.serverName)} interface=${q(
        config.hotspot.interface,
      )} address-pool=${q(config.hotspot.poolName)} profile=${q(
        config.hotspot.profileName,
      )} disabled=no`,
    );

    for (const up of config.hotspot.defaultUserProfiles) {
      const ratePart = up.rateLimit?.trim()
        ? ` rate-limit=${q(up.rateLimit)}`
        : "";
      const sessPart = up.sessionTimeout?.trim()
        ? ` session-timeout=${q(up.sessionTimeout)}`
        : "";
      lines.push(
        `/ip hotspot user profile add name=${q(up.name)} shared-users=${q(
          up.sharedUsers || "1",
        )}${ratePart}${sessPart}`,
      );
    }
    lines.push("");
  }

  if (config.pppoeServer.enabled) {
    lines.push(`# 6. PPPoE Server Stack`);
    lines.push(
      `/ip pool add name=${q(config.pppoeServer.poolName)} ranges=${q(
        config.pppoeServer.poolRange,
      )}`,
    );
    lines.push(
      `/ppp profile add name=${q(
        config.pppoeServer.defaultProfileName,
      )} local-address=${q(config.pppoeServer.localAddress)} remote-address=${q(
        config.pppoeServer.poolName,
      )} dns-server=${q(
        config.pppoeServer.dnsServers || "8.8.8.8,1.1.1.1",
      )} only-one=yes`,
    );

    for (const prof of config.pppoeServer.profiles) {
      const ratePart = prof.rateLimit?.trim()
        ? ` rate-limit=${q(prof.rateLimit)}`
        : "";
      const commentPart = prof.comment?.trim()
        ? ` comment=${q(prof.comment)}`
        : "";
      lines.push(
        `/ppp profile add name=${q(prof.name)} local-address=${q(
          config.pppoeServer.localAddress,
        )} remote-address=${q(config.pppoeServer.poolName)} dns-server=${q(
          config.pppoeServer.dnsServers || "8.8.8.8,1.1.1.1",
        )} only-one=yes${ratePart}${commentPart}`,
      );
    }

    lines.push(
      `/interface pppoe-server server add service-name=${q(
        config.pppoeServer.serviceName,
      )} interface=${q(config.pppoeServer.interface)} default-profile=${q(
        config.pppoeServer.defaultProfileName,
      )} one-session-per-host=${
        config.pppoeServer.oneSessionPerHost ? "yes" : "no"
      } disabled=no`,
    );
    lines.push("");
  }

  if (config.bridge.enabled && config.bridge.bridges.length > 0) {
    const portLines: string[] = [];
    for (const br of config.bridge.bridges) {
      for (const port of br.ports) {
        portLines.push(
          `/interface bridge port add bridge=${q(br.name)} interface=${q(port)}`,
        );
      }
    }
    if (portLines.length > 0) {
      lines.push(`# 7. Bridge Ports Assignment (Executed Last for Safety)`);
      lines.push(...portLines);
      lines.push("");
    }
  }

  return lines.join("\n").trim() + "\n";
}
