export type WanMode = "dhcp" | "pppoe-client" | "static-p2p";

export interface SystemBasicConfig {
  enabled: boolean;
  identity: string;
  dnsServers: string;
  allowRemoteRequests: boolean;
  timezone: string;
  enableNtp: boolean;
  ntpServers: string;
}

export interface WanConfig {
  enabled: boolean;
  mode: WanMode;
  interface: string;
  pppoeName: string;
  pppoeUsername: string;
  pppoePassword: string;
  pppoeServiceName?: string;
  address?: string;
  gateway?: string;
  usePeerDns: boolean;
  addDefaultRoute: boolean;
  enableNatMasquerade: boolean;
}

export interface P2pLinkItem {
  name: string;
  interface: string;
  address: string;
  comment?: string;
  remoteNetwork?: string;
  gateway?: string;
}

export interface P2pLinkConfig {
  enabled: boolean;
  links: P2pLinkItem[];
}

export interface BridgeItem {
  name: string;
  ports: string[];
  comment?: string;
}

export interface BridgeConfig {
  enabled: boolean;
  bridges: BridgeItem[];
}

export interface HotspotProfilePreset {
  name: string;
  sharedUsers: string;
  rateLimit?: string;
  sessionTimeout?: string;
}

export interface HotspotSetupConfig {
  enabled: boolean;
  interface: string;
  addressCidr: string;
  poolName: string;
  poolRange: string;
  setupDhcpServer: boolean;
  dhcpLeaseTime: string;
  serverName: string;
  profileName: string;
  dnsName: string;
  loginBy: string;
  htmlDirectory: string;
  defaultUserProfiles: HotspotProfilePreset[];
}

export interface PppoeProfilePreset {
  name: string;
  rateLimit?: string;
  comment?: string;
}

export interface PppoeServerConfig {
  enabled: boolean;
  interface: string;
  serviceName: string;
  localAddress: string;
  poolName: string;
  poolRange: string;
  dnsServers: string;
  oneSessionPerHost: boolean;
  defaultProfileName: string;
  profiles: PppoeProfilePreset[];
}

export interface SetupOptions {
  createBackupBeforeApply: boolean;
  skipExisting: boolean;
}

export interface SetupConfig {
  system: SystemBasicConfig;
  wan: WanConfig;
  p2p: P2pLinkConfig;
  bridge: BridgeConfig;
  hotspot: HotspotSetupConfig;
  pppoeServer: PppoeServerConfig;
  options: SetupOptions;
}

export type SetupTemplateCategory =
  | "hotspot"
  | "hybrid"
  | "p2p"
  | "bridge"
  | "custom";

export interface SetupTemplate {
  id: string;
  name: string;
  description: string;
  category: SetupTemplateCategory;
  isBuiltIn: boolean;
  config: SetupConfig;
  createdAt?: string;
  updatedAt?: string;
}

export interface InspectedInterface {
  name: string;
  type: string;
  running: boolean;
  disabled: boolean;
  macAddress?: string;
  comment?: string;
}

export interface RouterInspectionResult {
  identity: string;
  version: string;
  majorVersion: 6 | 7;
  boardName: string;
  managementIp: string;
  managementInterface: string | null;
  interfaces: InspectedInterface[];
  bridges: { name: string; ports: string[] }[];
  ipAddresses: { address: string; interface: string; network?: string }[];
  dhcpClients: { interface: string; status?: string }[];
  pppoeClients: { name: string; interface: string }[];
  pppoeServers: { serviceName: string; interface: string }[];
  hotspotServers: {
    name: string;
    interface: string;
    addressPool: string;
    profile: string;
  }[];
  natRulesCount: number;
  configurationStatus: "unconfigured" | "partial" | "configured";
  statusReasons: string[];
}

export type SetupStepStatus = "success" | "skipped" | "failed" | "warning";

export type SetupStepSection =
  | "backup"
  | "system"
  | "wan"
  | "p2p"
  | "bridge"
  | "hotspot"
  | "pppoe";

export interface SetupStepResult {
  id: string;
  section: SetupStepSection;
  label: string;
  status: SetupStepStatus;
  message: string;
  commandPreview?: string;
}

export interface SetupApplyResponse {
  backupName?: string;
  steps: SetupStepResult[];
  summary: {
    total: number;
    success: number;
    skipped: number;
    warning: number;
    failed: number;
  };
}
