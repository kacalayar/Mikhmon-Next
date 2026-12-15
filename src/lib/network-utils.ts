import type { SetupConfig } from "@/types/setup";

const IPV4_PART = "(25[0-5]|2[0-4]\\d|1\\d\\d|[1-9]?\\d)";
export const IPV4_REGEX = new RegExp(
  `^${IPV4_PART}\\.${IPV4_PART}\\.${IPV4_PART}\\.${IPV4_PART}$`,
);

export function isValidPoolRange(value: string): boolean {
  const segments = value
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  if (segments.length === 0) return false;

  return segments.every((segment) => {
    const bounds = segment.split("-").map((b) => b.trim());
    if (bounds.length === 1) {
      return isValidIpv4(bounds[0]);
    }
    if (bounds.length === 2) {
      return (
        isValidIpv4(bounds[0]) &&
        isValidIpv4(bounds[1]) &&
        ipv4ToInt(bounds[0]) <= ipv4ToInt(bounds[1])
      );
    }
    return false;
  });
}

export interface ParsedCidr {
  ip: string;
  ipInt: number;
  prefix: number;
  network: string;
  networkCidr: string;
  broadcast: string;
  firstHost: string;
  lastHost: string;
  hostCount: number;
  isNetworkOrBroadcast: boolean;
}

export function isValidIpv4(ip: string): boolean {
  return IPV4_REGEX.test(ip.trim());
}

export function ipv4ToInt(ip: string): number {
  const parts = ip.trim().split(".").map(Number);
  return (
    ((parts[0] << 24) | (parts[1] << 16) | (parts[2] << 8) | parts[3]) >>> 0
  );
}

export function intToIpv4(num: number): string {
  const n = num >>> 0;
  return [
    (n >>> 24) & 255,
    (n >>> 16) & 255,
    (n >>> 8) & 255,
    n & 255,
  ].join(".");
}

export function parseCidr(cidr: string): ParsedCidr | null {
  const trimmed = cidr.trim();
  const slashIndex = trimmed.indexOf("/");
  if (slashIndex === -1) return null;

  const ip = trimmed.slice(0, slashIndex).trim();
  const prefixStr = trimmed.slice(slashIndex + 1).trim();

  if (!isValidIpv4(ip) || !/^\d{1,2}$/.test(prefixStr)) {
    return null;
  }

  const prefix = Number(prefixStr);
  if (prefix < 8 || prefix > 30) {
    return null;
  }

  const ipInt = ipv4ToInt(ip);
  const mask = (-1 << (32 - prefix)) >>> 0;
  const networkInt = (ipInt & mask) >>> 0;
  const broadcastInt = (networkInt | (~mask >>> 0)) >>> 0;
  const firstHostInt = (networkInt + 1) >>> 0;
  const lastHostInt = (broadcastInt - 1) >>> 0;
  const hostCount =
    lastHostInt >= firstHostInt ? lastHostInt - firstHostInt + 1 : 0;

  return {
    ip,
    ipInt,
    prefix,
    network: intToIpv4(networkInt),
    networkCidr: `${intToIpv4(networkInt)}/${prefix}`,
    broadcast: intToIpv4(broadcastInt),
    firstHost: intToIpv4(firstHostInt),
    lastHost: intToIpv4(lastHostInt),
    hostCount,
    isNetworkOrBroadcast: ipInt === networkInt || ipInt === broadcastInt,
  };
}

export function suggestPoolRange(cidr: string): string | null {
  const parsed = parseCidr(cidr);
  if (!parsed || parsed.hostCount < 2) return null;

  const firstInt = ipv4ToInt(parsed.firstHost);
  const lastInt = ipv4ToInt(parsed.lastHost);

  if (parsed.ipInt <= firstInt) {
    return firstInt + 1 === lastInt
      ? `${parsed.lastHost}-${parsed.lastHost}`
      : `${intToIpv4(firstInt + 1)}-${parsed.lastHost}`;
  }

  if (parsed.ipInt >= lastInt) {
    return firstInt === lastInt - 1
      ? `${parsed.firstHost}-${parsed.firstHost}`
      : `${parsed.firstHost}-${intToIpv4(lastInt - 1)}`;
  }

  const leftRange =
    firstInt === parsed.ipInt - 1
      ? parsed.firstHost
      : `${parsed.firstHost}-${intToIpv4(parsed.ipInt - 1)}`;
  const rightRange =
    parsed.ipInt + 1 === lastInt
      ? parsed.lastHost
      : `${intToIpv4(parsed.ipInt + 1)}-${parsed.lastHost}`;

  return `${leftRange},${rightRange}`;
}

export function escapeRouterOSValue(value: string): string {
  const cleaned = value.replace(/[\r\n]+/g, " ").trim();
  const escaped = cleaned
    .replace(/\\/g, "\\\\")
    .replace(/"/g, '\\"')
    .replace(/\$/g, "\\$");

  if (cleaned === "" || /[\s"=;,#(){}[\]$\\]/.test(cleaned)) {
    return `"${escaped}"`;
  }
  return escaped;
}

export function sanitizeSetupConfigForTemplate(config: SetupConfig): SetupConfig {
  const cloned = structuredClone(config);
  cloned.wan.pppoePassword = "";
  return cloned;
}
