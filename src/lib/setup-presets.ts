import type {
  RouterInspectionResult,
  SetupConfig,
  SetupTemplate,
} from "@/types/setup";

export function createEmptySetupConfig(): SetupConfig {
  return {
    system: {
      enabled: true,
      identity: "MikroTik-Router",
      dnsServers: "8.8.8.8,1.1.1.1",
      allowRemoteRequests: true,
      timezone: "Asia/Jakarta",
      enableNtp: true,
      ntpServers: "id.pool.ntp.org",
    },
    wan: {
      enabled: false,
      mode: "dhcp",
      interface: "ether1",
      pppoeName: "pppoe-out1",
      pppoeUsername: "",
      pppoePassword: "",
      pppoeServiceName: "",
      address: "",
      gateway: "",
      usePeerDns: true,
      addDefaultRoute: true,
      enableNatMasquerade: true,
    },
    p2p: {
      enabled: false,
      links: [],
    },
    bridge: {
      enabled: false,
      bridges: [],
    },
    hotspot: {
      enabled: false,
      interface: "bridge-hotspot",
      addressCidr: "10.10.10.1/24",
      poolName: "pool-hotspot",
      poolRange: "10.10.10.2-10.10.10.254",
      setupDhcpServer: true,
      dhcpLeaseTime: "1h",
      serverName: "hotspot1",
      profileName: "hsprof1",
      dnsName: "hotspot.net",
      loginBy: "http-chap,http-pap,cookie,mac-cookie",
      htmlDirectory: "hotspot",
      defaultUserProfiles: [],
    },
    pppoeServer: {
      enabled: false,
      interface: "bridge-pppoe",
      serviceName: "pppoe-service1",
      localAddress: "10.20.20.1",
      poolName: "pool-pppoe",
      poolRange: "10.20.20.2-10.20.20.254",
      dnsServers: "8.8.8.8,1.1.1.1",
      oneSessionPerHost: true,
      defaultProfileName: "profile-pppoe",
      profiles: [],
    },
    options: {
      createBackupBeforeApply: true,
      skipExisting: true,
    },
  };
}

interface PresetOverrides {
  system?: Partial<SetupConfig["system"]>;
  wan?: Partial<SetupConfig["wan"]>;
  p2p?: Partial<SetupConfig["p2p"]>;
  bridge?: Partial<SetupConfig["bridge"]>;
  hotspot?: Partial<SetupConfig["hotspot"]>;
  pppoeServer?: Partial<SetupConfig["pppoeServer"]>;
}

function buildPresetConfig(overrides: PresetOverrides): SetupConfig {
  const base = createEmptySetupConfig();
  return {
    ...base,
    system: { ...base.system, ...overrides.system },
    wan: { ...base.wan, ...overrides.wan },
    p2p: { ...base.p2p, ...overrides.p2p },
    bridge: { ...base.bridge, ...overrides.bridge },
    hotspot: { ...base.hotspot, ...overrides.hotspot },
    pppoeServer: { ...base.pppoeServer, ...overrides.pppoeServer },
  };
}

export const BUILT_IN_SETUP_TEMPLATES: SetupTemplate[] = [
  {
    id: "preset-hotspot-standard",
    name: "Hotspot Voucher Standar",
    description:
      "Setup cepat router voucher: WAN DHCP + NAT Masquerade, Bridge LAN/AP, DHCP Server, dan Hotspot Server siap cetak voucher Mikhmon.",
    category: "hotspot",
    isBuiltIn: true,
    config: buildPresetConfig({
      system: { identity: "MikroTik-Hotspot" },
      wan: { enabled: true, mode: "dhcp", usePeerDns: false },
      bridge: {
        enabled: true,
        bridges: [
          {
            name: "bridge-hotspot",
            ports: ["ether2", "ether3", "ether4"],
            comment: "Bridge LAN Hotspot Voucher",
          },
        ],
      },
      hotspot: {
        enabled: true,
        serverName: "hotspot-voucher",
        profileName: "hsprof-voucher",
        defaultUserProfiles: [
          {
            name: "Voucher-1Jam",
            sharedUsers: "1",
            rateLimit: "2M/3M",
            sessionTimeout: "1h",
          },
          {
            name: "Voucher-1Hari",
            sharedUsers: "1",
            rateLimit: "3M/5M",
            sessionTimeout: "1d",
          },
        ],
      },
    }),
  },
  {
    id: "preset-hybrid-hotspot-pppoe",
    name: "Hybrid Hotspot Voucher + PPPoE Server",
    description:
      "Topologi RT/RW Net lengkap: WAN PPPoE Client ke ISP + NAT, bridge terpisah untuk Hotspot Voucher dan pelanggan PPPoE rumahan.",
    category: "hybrid",
    isBuiltIn: true,
    config: buildPresetConfig({
      system: { identity: "MikroTik-RTRWNet" },
      wan: {
        enabled: true,
        mode: "pppoe-client",
        pppoeUsername: "user-isp@isp.net",
        usePeerDns: false,
      },
      bridge: {
        enabled: true,
        bridges: [
          {
            name: "bridge-hotspot",
            ports: ["ether2", "ether3"],
            comment: "Bridge Area Hotspot Voucher",
          },
          {
            name: "bridge-pppoe",
            ports: ["ether4", "ether5"],
            comment: "Bridge Pelanggan PPPoE",
          },
        ],
      },
      hotspot: {
        enabled: true,
        serverName: "hotspot-voucher",
        profileName: "hsprof-voucher",
        dnsName: "wifi.net",
        defaultUserProfiles: [
          {
            name: "Voucher-3Jam",
            sharedUsers: "1",
            rateLimit: "2M/3M",
            sessionTimeout: "3h",
          },
          {
            name: "Voucher-1Hari",
            sharedUsers: "1",
            rateLimit: "3M/5M",
            sessionTimeout: "1d",
          },
        ],
      },
      pppoeServer: {
        enabled: true,
        serviceName: "pppoe-server1",
        profiles: [
          { name: "PPPoE-5M", rateLimit: "5M/5M", comment: "Paket Rumahan 5 Mbps" },
          { name: "PPPoE-10M", rateLimit: "10M/10M", comment: "Paket Rumahan 10 Mbps" },
          { name: "PPPoE-20M", rateLimit: "20M/20M", comment: "Paket Rumahan 20 Mbps" },
        ],
      },
    }),
  },
  {
    id: "preset-p2p-hotspot",
    name: "P2P Static (/30) + Hotspot Voucher",
    description:
      "Cocok untuk router distribusi/tower dengan uplink & downlink Point-to-Point (/30) static route ditambah layanan Hotspot Voucher lokal.",
    category: "p2p",
    isBuiltIn: true,
    config: buildPresetConfig({
      system: { identity: "MikroTik-P2P-Hotspot" },
      wan: {
        enabled: true,
        mode: "static-p2p",
        address: "172.16.0.2/30",
        gateway: "172.16.0.1",
        usePeerDns: false,
      },
      p2p: {
        enabled: true,
        links: [
          {
            name: "p2p-downlink-1",
            interface: "ether2",
            address: "10.255.0.1/30",
            comment: "P2P Downlink Radio/Router Cabang",
            remoteNetwork: "",
            gateway: "",
          },
        ],
      },
      bridge: {
        enabled: true,
        bridges: [
          {
            name: "bridge-hotspot",
            ports: ["ether3", "ether4", "ether5"],
            comment: "Bridge Hotspot Lokal",
          },
        ],
      },
      hotspot: {
        enabled: true,
        serverName: "hotspot-voucher",
        profileName: "hsprof-voucher",
      },
    }),
  },
  {
    id: "preset-bridge-hotspot",
    name: "Bridge + Hotspot Only (Router Cabang)",
    description:
      "Fokus konfigurasi Bridge port, DHCP Server, dan Hotspot Voucher tanpa mengubah konfigurasi WAN yang sudah ada.",
    category: "bridge",
    isBuiltIn: true,
    config: buildPresetConfig({
      system: { enabled: false, identity: "MikroTik-Cabang", enableNtp: false },
      bridge: {
        enabled: true,
        bridges: [
          {
            name: "bridge-hotspot",
            ports: ["ether2", "ether3", "ether4"],
            comment: "Bridge Hotspot Cabang",
          },
        ],
      },
      hotspot: {
        enabled: true,
        addressCidr: "10.10.20.1/24",
        poolRange: "10.10.20.2-10.10.20.254",
        serverName: "hotspot-cabang",
        profileName: "hsprof-cabang",
        dnsName: "voucher.net",
      },
    }),
  },
];

export function isBuiltInTemplateId(id: string): boolean {
  return BUILT_IN_SETUP_TEMPLATES.some((t) => t.id === id);
}

const VIRTUAL_IFACE_TYPES = new Set([
  "bridge",
  "pppoe-out",
  "pppoe-in",
  "vlan",
  "loopback",
  "vpls",
  "ovpn-out",
  "l2tp-out",
  "eoip-tunnel",
  "gre-tunnel",
]);

export function mapPresetToInterfaces(
  config: SetupConfig,
  inspection: RouterInspectionResult,
): SetupConfig {
  const cloned = structuredClone(config);

  const physicalPorts = inspection.interfaces
    .filter((i) => !VIRTUAL_IFACE_TYPES.has(i.type) && !i.disabled)
    .map((i) => i.name);

  if (physicalPorts.length === 0) {
    return cloned;
  }

  const mgmt = inspection.managementInterface;
  const safePorts = physicalPorts.filter((p) => p !== mgmt);
  const candidatePool = safePorts.length > 0 ? safePorts : physicalPorts;

  if (cloned.wan.enabled) {
    if (physicalPorts.includes(cloned.wan.interface)) {
      if (cloned.wan.interface === mgmt && safePorts.length > 0) {
        cloned.wan.interface = safePorts[0];
      }
    } else {
      cloned.wan.interface = candidatePool[0];
    }
  }

  const remainingPorts = candidatePool.filter(
    (p) => !cloned.wan.enabled || p !== cloned.wan.interface,
  );

  if (cloned.p2p.enabled && cloned.p2p.links.length > 0) {
    let p2pIdx = 0;
    for (const link of cloned.p2p.links) {
      if (!physicalPorts.includes(link.interface) || link.interface === mgmt) {
        if (remainingPorts[p2pIdx]) {
          link.interface = remainingPorts[p2pIdx];
          p2pIdx++;
        }
      }
    }
  }

  const usedByP2p = new Set(
    cloned.p2p.enabled ? cloned.p2p.links.map((l) => l.interface) : [],
  );
  const availableForBridge = remainingPorts.filter((p) => !usedByP2p.has(p));

  if (cloned.bridge.enabled && cloned.bridge.bridges.length > 0) {
    const bridgeCount = cloned.bridge.bridges.length;
    if (availableForBridge.length > 0) {
      const perBridge = Math.max(
        1,
        Math.floor(availableForBridge.length / bridgeCount),
      );
      let bCursor = 0;
      cloned.bridge.bridges.forEach((bridge, idx) => {
        const isLast = idx === bridgeCount - 1;
        const slice = isLast
          ? availableForBridge.slice(bCursor)
          : availableForBridge.slice(bCursor, bCursor + perBridge);
        bCursor += perBridge;
        bridge.ports =
          slice.length > 0
            ? slice
            : bridge.ports.filter((p) => physicalPorts.includes(p));
      });
    } else {
      cloned.bridge.bridges.forEach((bridge) => {
        bridge.ports = bridge.ports.filter((p) => physicalPorts.includes(p));
      });
    }
  }

  return cloned;
}
