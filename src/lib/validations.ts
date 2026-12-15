import { z } from "zod";
import {
  isValidIpv4,
  parseCidr,
  POOL_RANGE_REGEX,
} from "@/lib/network-utils";

// Router validation schemas
export const routerSchema = z.object({
  name: z.string().min(1, "Name is required").max(100),
  host: z.string().min(1, "Host is required").max(255),
  port: z.coerce.number().int().min(1).max(65535).default(8728),
  username: z.string().min(1, "Username is required").max(100),
  password: z.string().min(1, "Password is required").max(255),
  hotspotName: z.string().max(100).optional(),
  dnsName: z.string().max(255).optional(),
  currency: z.string().max(10).default("Rp"),
  autoReload: z.coerce.number().int().min(0).max(3600).default(10),
  liveReport: z.boolean().default(true),
  timezone: z.string().max(64).default("Asia/Jakarta"),
});

export const routerUpdateSchema = routerSchema.partial();

// Connection test schema
export const connectionTestSchema = z.object({
  host: z.string().min(1, "Host is required").max(255),
  port: z.coerce.number().int().min(1).max(65535).default(8728),
});

// Hotspot user schemas
export const hotspotUserSchema = z.object({
  name: z.string().min(1, "Username is required").max(100),
  password: z.string().max(255).optional(),
  profile: z.string().min(1, "Profile is required").max(100),
  comment: z.string().max(255).optional(),
  disabled: z.boolean().optional(),
  server: z.string().max(100).optional(),
  "limit-uptime": z.string().max(50).optional(),
  "limit-bytes-in": z.string().max(50).optional(),
  "limit-bytes-out": z.string().max(50).optional(),
  "limit-bytes-total": z.string().max(50).optional(),
});

export const hotspotUserUpdateSchema = z.object({
  id: z.string().min(1, "User ID is required"),
  action: z.enum(["enable", "disable", "reset"]).optional(),
  server: z.string().max(100).optional(),
  name: z.string().max(100).optional(),
  password: z.string().max(255).optional(),
  profile: z.string().max(100).optional(),
  "mac-address": z.string().max(20).optional(),
  "limit-uptime": z.string().max(50).optional(),
  "limit-bytes-total": z.string().max(50).optional(),
  comment: z.string().max(255).optional(),
});

// Hotspot profile schema
export const hotspotProfileSchema = z
  .object({
    name: z.string().min(1, "Name is required").max(100),
    "address-pool": z.string().max(100).optional(),
    "shared-users": z.string().max(10).optional(),
    "rate-limit": z.string().max(100).optional(),
    "session-timeout": z.string().max(50).optional(),
    "idle-timeout": z.string().max(50).optional(),
    "keepalive-timeout": z.string().max(50).optional(),
    "parent-queue": z.string().max(100).optional(),
    expmode: z.enum(["0", "rem", "ntf", "remc", "ntfc"]).optional(),
    validity: z.string().max(50).optional(),
    price: z.string().max(50).optional(),
    sellingPrice: z.string().max(50).optional(),
    lockUser: z.enum(["Enable", "Disable"]).optional(),
  })
  .refine(
    (data) => !data.expmode || data.expmode === "0" || !!data.validity?.trim(),
    {
      message: "Validity is required when Expired Mode is enabled",
      path: ["validity"],
    },
  );

// Generate users schema
export const generateUsersSchema = z.object({
  prefix: z.string().max(20).default(""),
  profile: z.string().min(1, "Profile is required").max(100),
  quantity: z.coerce.number().int().min(1).max(1000).default(1),
  usernameLength: z.coerce.number().int().min(4).max(20).default(6),
  passwordLength: z.coerce.number().int().min(4).max(20).default(6),
  usernameType: z.enum(["numeric", "alphanumeric", "alpha"]).default("numeric"),
  passwordType: z
    .enum(["numeric", "alphanumeric", "alpha", "same"])
    .default("same"),
  comment: z.string().max(255).optional(),
  server: z.string().max(100).optional(),
});

// PPP secret schema
export const pppSecretSchema = z.object({
  name: z.string().min(1, "Name is required").max(100),
  password: z.string().max(255).optional(),
  service: z.string().min(1, "Service is required").max(50),
  profile: z.string().min(1, "Profile is required").max(100),
  "local-address": z.string().max(50).optional(),
  "remote-address": z.string().max(50).optional(),
  comment: z.string().max(255).optional(),
});

// IP Binding schema
export const ipBindingSchema = z.object({
  "mac-address": z.string().max(20).optional(),
  address: z.string().max(50).optional(),
  "to-address": z.string().max(50).optional(),
  server: z.string().max(100).optional(),
  type: z.enum(["regular", "bypassed", "blocked"]).default("regular"),
  comment: z.string().max(255).optional(),
});

// Session/Cookie data schema
export const sessionDataSchema = z.object({
  id: z.string(),
  name: z.string(),
  host: z.string(),
  port: z.number(),
  user: z.string(),
  password: z.string(),
});

// Utility function to validate and parse
export function validateInput<T>(
  schema: z.ZodSchema<T>,
  data: unknown,
): { success: true; data: T } | { success: false; error: string } {
  const result = schema.safeParse(data);
  if (!result.success) {
    const errors = result.error.issues
      .map((e: z.ZodIssue) => e.message)
      .join(", ");
    return { success: false, error: errors };
  }
  return { success: true, data: result.data };
}

// ID parameter validation (for ?id=xxx query params)
export const idParamSchema = z.string().min(1, "ID is required");

// IP Binding action schema (for PUT operations)
export const ipBindingActionSchema = z.object({
  id: z.string().min(1, "ID is required"),
  action: z.enum(["enable", "disable"]),
});

// Quick Print package schema
export const quickPrintSchema = z.object({
  name: z.string().min(1, "Name is required").max(100),
  server: z.string().max(100).default("all"),
  userMode: z.string().max(50).default("u"),
  nameLength: z.coerce.number().int().min(4).max(20).default(6),
  prefix: z.string().max(20).default(""),
  character: z.string().max(20).default("0123456789"),
  profile: z.string().min(1, "Profile is required").max(100),
  timeLimit: z.string().max(50).optional(),
  dataLimit: z.string().max(50).optional(),
  dataUnit: z.string().max(20).optional(),
  comment: z.string().max(255).optional(),
  validity: z.string().max(50).optional(),
  price: z.string().max(50).optional(),
  sellingPrice: z.string().max(50).optional(),
});

// Report filter schema
export const reportFilterSchema = z.object({
  idhr: z.string().optional(),
  idbl: z.string().optional(),
});

// Easy Setup validation schemas
const safeRouterOSNameRegex = /^[a-zA-Z0-9._-]+$/;

const safeNameField = (label: string) =>
  z
    .string()
    .trim()
    .min(1, `${label} wajib diisi`)
    .max(64, `${label} maksimal 64 karakter`)
    .regex(
      safeRouterOSNameRegex,
      `${label} hanya boleh berisi huruf, angka, titik, garis bawah, atau tanda hubung`,
    );

export const setupConfigSchema = z
  .object({
    system: z.object({
      enabled: z.boolean(),
      identity: z.string().trim().max(64),
      dnsServers: z.string().trim().max(120),
      allowRemoteRequests: z.boolean(),
      timezone: z.string().trim().max(64),
      enableNtp: z.boolean(),
      ntpServers: z.string().trim().max(120),
    }),
    wan: z.object({
      enabled: z.boolean(),
      mode: z.enum(["dhcp", "pppoe-client", "static-p2p"]),
      interface: z.string().trim().max(64),
      pppoeName: z.string().trim().max(64),
      pppoeUsername: z.string().trim().max(100),
      pppoePassword: z.string().max(100),
      pppoeServiceName: z.string().trim().max(64).optional(),
      address: z.string().trim().max(32).optional(),
      gateway: z.string().trim().max(32).optional(),
      usePeerDns: z.boolean(),
      addDefaultRoute: z.boolean(),
      enableNatMasquerade: z.boolean(),
    }),
    p2p: z.object({
      enabled: z.boolean(),
      links: z
        .array(
          z.object({
            name: safeNameField("Nama P2P"),
            interface: z.string().trim().min(1, "Interface P2P wajib diisi").max(64),
            address: z.string().trim().max(32),
            comment: z.string().trim().max(100).optional(),
            remoteNetwork: z.string().trim().max(32).optional(),
            gateway: z.string().trim().max(32).optional(),
          }),
        )
        .max(20),
    }),
    bridge: z.object({
      enabled: z.boolean(),
      bridges: z
        .array(
          z.object({
            name: safeNameField("Nama Bridge"),
            ports: z.array(z.string().trim().min(1).max(64)).max(32),
            comment: z.string().trim().max(100).optional(),
          }),
        )
        .max(10),
    }),
    hotspot: z.object({
      enabled: z.boolean(),
      interface: z.string().trim().max(64),
      addressCidr: z.string().trim().max(32),
      poolName: z.string().trim().max(64),
      poolRange: z.string().trim().max(120),
      setupDhcpServer: z.boolean(),
      dhcpLeaseTime: z.string().trim().max(20),
      serverName: z.string().trim().max(64),
      profileName: z.string().trim().max(64),
      dnsName: z.string().trim().max(100),
      loginBy: z.string().trim().max(100),
      htmlDirectory: z.string().trim().max(64),
      defaultUserProfiles: z
        .array(
          z.object({
            name: safeNameField("Nama Profil Hotspot"),
            sharedUsers: z.string().trim().min(1).max(10),
            rateLimit: z.string().trim().max(40).optional(),
            sessionTimeout: z.string().trim().max(20).optional(),
          }),
        )
        .max(20),
    }),
    pppoeServer: z.object({
      enabled: z.boolean(),
      interface: z.string().trim().max(64),
      serviceName: z.string().trim().max(64),
      localAddress: z.string().trim().max(32),
      poolName: z.string().trim().max(64),
      poolRange: z.string().trim().max(120),
      dnsServers: z.string().trim().max(120),
      oneSessionPerHost: z.boolean(),
      defaultProfileName: z.string().trim().max(64),
      profiles: z
        .array(
          z.object({
            name: safeNameField("Nama Profil PPPoE"),
            rateLimit: z.string().trim().max(40).optional(),
            comment: z.string().trim().max(100).optional(),
          }),
        )
        .max(20),
    }),
    options: z.object({
      createBackupBeforeApply: z.boolean(),
      skipExisting: z.boolean(),
    }),
  })
  .superRefine((data, ctx) => {
    if (data.wan.enabled) {
      if (!data.wan.interface) {
        ctx.addIssue({
          code: "custom",
          path: ["wan", "interface"],
          message: "Interface WAN wajib dipilih",
        });
      }
      if (data.wan.mode === "pppoe-client") {
        if (!data.wan.pppoeName || !safeRouterOSNameRegex.test(data.wan.pppoeName)) {
          ctx.addIssue({
            code: "custom",
            path: ["wan", "pppoeName"],
            message: "Nama interface PPPoE Client tidak valid",
          });
        }
        if (!data.wan.pppoeUsername) {
          ctx.addIssue({
            code: "custom",
            path: ["wan", "pppoeUsername"],
            message: "Username PPPoE ISP wajib diisi",
          });
        }
      }
      if (data.wan.mode === "static-p2p") {
        const parsedWan = data.wan.address ? parseCidr(data.wan.address) : null;
        if (!parsedWan || parsedWan.isNetworkOrBroadcast) {
          ctx.addIssue({
            code: "custom",
            path: ["wan", "address"],
            message: "Alamat IP WAN Static harus format CIDR valid (misal 172.16.0.2/30)",
          });
        }
        if (
          data.wan.addDefaultRoute &&
          (!data.wan.gateway || !isValidIpv4(data.wan.gateway))
        ) {
          ctx.addIssue({
            code: "custom",
            path: ["wan", "gateway"],
            message: "Gateway WAN Static harus berupa IPv4 valid",
          });
        }
      }
    }

    if (data.p2p.enabled) {
      data.p2p.links.forEach((link, idx) => {
        const parsedLink = parseCidr(link.address);
        if (!parsedLink || parsedLink.isNetworkOrBroadcast) {
          ctx.addIssue({
            code: "custom",
            path: ["p2p", "links", idx, "address"],
            message: `Alamat P2P "${link.name}" harus format CIDR valid (misal 10.255.0.1/30)`,
          });
        }
        if (link.remoteNetwork && !parseCidr(link.remoteNetwork)) {
          ctx.addIssue({
            code: "custom",
            path: ["p2p", "links", idx, "remoteNetwork"],
            message: `Remote network "${link.name}" harus format CIDR valid`,
          });
        }
        if (link.gateway && !isValidIpv4(link.gateway)) {
          ctx.addIssue({
            code: "custom",
            path: ["p2p", "links", idx, "gateway"],
            message: `Gateway static route "${link.name}" harus berupa IPv4 valid`,
          });
        }
      });
    }

    if (data.hotspot.enabled) {
      if (!data.hotspot.interface) {
        ctx.addIssue({
          code: "custom",
          path: ["hotspot", "interface"],
          message: "Interface Hotspot wajib dipilih",
        });
      }
      const parsedHs = parseCidr(data.hotspot.addressCidr);
      if (!parsedHs || parsedHs.isNetworkOrBroadcast) {
        ctx.addIssue({
          code: "custom",
          path: ["hotspot", "addressCidr"],
          message: "IP Gateway Hotspot harus format CIDR valid (misal 10.10.10.1/24)",
        });
      }
      if (!data.hotspot.poolName || !safeRouterOSNameRegex.test(data.hotspot.poolName)) {
        ctx.addIssue({
          code: "custom",
          path: ["hotspot", "poolName"],
          message: "Nama IP Pool Hotspot tidak valid",
        });
      }
      if (!POOL_RANGE_REGEX.test(data.hotspot.poolRange)) {
        ctx.addIssue({
          code: "custom",
          path: ["hotspot", "poolRange"],
          message: "Range IP Pool Hotspot tidak valid (contoh: 10.10.10.2-10.10.10.254)",
        });
      }
      if (!data.hotspot.serverName || !safeRouterOSNameRegex.test(data.hotspot.serverName)) {
        ctx.addIssue({
          code: "custom",
          path: ["hotspot", "serverName"],
          message: "Nama Hotspot Server tidak valid",
        });
      }
      if (!data.hotspot.profileName || !safeRouterOSNameRegex.test(data.hotspot.profileName)) {
        ctx.addIssue({
          code: "custom",
          path: ["hotspot", "profileName"],
          message: "Nama Hotspot Profile tidak valid",
        });
      }
    }

    if (data.pppoeServer.enabled) {
      if (!data.pppoeServer.interface) {
        ctx.addIssue({
          code: "custom",
          path: ["pppoeServer", "interface"],
          message: "Interface PPPoE Server wajib dipilih",
        });
      }
      if (!data.pppoeServer.serviceName || !safeRouterOSNameRegex.test(data.pppoeServer.serviceName)) {
        ctx.addIssue({
          code: "custom",
          path: ["pppoeServer", "serviceName"],
          message: "Service Name PPPoE Server tidak valid",
        });
      }
      if (!isValidIpv4(data.pppoeServer.localAddress)) {
        ctx.addIssue({
          code: "custom",
          path: ["pppoeServer", "localAddress"],
          message: "Local Address PPPoE harus berupa IPv4 valid",
        });
      }
      if (!data.pppoeServer.poolName || !safeRouterOSNameRegex.test(data.pppoeServer.poolName)) {
        ctx.addIssue({
          code: "custom",
          path: ["pppoeServer", "poolName"],
          message: "Nama IP Pool PPPoE tidak valid",
        });
      }
      if (!POOL_RANGE_REGEX.test(data.pppoeServer.poolRange)) {
        ctx.addIssue({
          code: "custom",
          path: ["pppoeServer", "poolRange"],
          message: "Range IP Pool PPPoE tidak valid",
        });
      }
      if (
        !data.pppoeServer.defaultProfileName ||
        !safeRouterOSNameRegex.test(data.pppoeServer.defaultProfileName)
      ) {
        ctx.addIssue({
          code: "custom",
          path: ["pppoeServer", "defaultProfileName"],
          message: "Nama Default PPPoE Profile tidak valid",
        });
      }
    }
  });

export const customTemplateSchema = z.object({
  name: z.string().trim().min(1, "Nama template wajib diisi").max(80),
  description: z.string().trim().max(300).default(""),
  category: z
    .enum(["hotspot", "hybrid", "p2p", "bridge", "custom"])
    .default("custom"),
  config: setupConfigSchema,
});

export const customTemplateUpdateSchema = customTemplateSchema.partial();

// Type exports
export type RouterInput = z.infer<typeof routerSchema>;
export type HotspotUserInput = z.infer<typeof hotspotUserSchema>;
export type HotspotProfileInput = z.infer<typeof hotspotProfileSchema>;
export type GenerateUsersInput = z.infer<typeof generateUsersSchema>;
export type PppSecretInput = z.infer<typeof pppSecretSchema>;
export type IpBindingInput = z.infer<typeof ipBindingSchema>;
export type SessionData = z.infer<typeof sessionDataSchema>;
export type IpBindingActionInput = z.infer<typeof ipBindingActionSchema>;
export type QuickPrintInput = z.infer<typeof quickPrintSchema>;
export type SetupConfigInput = z.infer<typeof setupConfigSchema>;
export type CustomTemplateInput = z.infer<typeof customTemplateSchema>;
