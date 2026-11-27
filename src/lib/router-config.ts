import { prisma } from "./prisma";
import { encrypt, decrypt, hashPassword } from "./crypto";
import type { MikrotikRouter, RouterConfig } from "@/types";

const isVercel =
  process.env.VERCEL === "1" ||
  process.env.DATABASE_URL ||
  process.env.POSTGRES_URL;

// Prefix for encrypted passwords to detect if already encrypted
const ENCRYPTED_PREFIX = "enc:";

/**
 * Encrypt password for storage. Fails loudly if AUTH_SECRET is missing.
 */
function encryptPassword(password: string): string {
  if (password.startsWith(ENCRYPTED_PREFIX)) {
    return password; // Already encrypted
  }
  return ENCRYPTED_PREFIX + encrypt(password);
}

/**
 * Decrypt password from storage
 */
function decryptPassword(password: string): string {
  if (!password.startsWith(ENCRYPTED_PREFIX)) {
    return password; // Not encrypted (legacy data)
  }
  try {
    return decrypt(password.substring(ENCRYPTED_PREFIX.length));
  } catch (error) {
    console.error("Failed to decrypt password:", error);
    return ""; // Return empty on decryption failure for security
  }
}

function mapRouterFromDB(row: {
  id: string;
  name: string;
  host: string;
  port: number;
  username: string;
  password: string;
  hotspotName: string | null;
  dnsName: string | null;
  currency: string;
  autoReload: number;
  createdAt: Date;
  updatedAt: Date;
}): MikrotikRouter {
  return {
    id: row.id,
    name: row.name,
    host: row.host,
    port: row.port,
    username: row.username,
    password: decryptPassword(row.password), // Decrypt when reading
    hotspotName: row.hotspotName || "",
    dnsName: row.dnsName || "",
    currency: row.currency,
    autoReload: row.autoReload,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

function mapRouterFromFile(router: MikrotikRouter): MikrotikRouter {
  return {
    ...router,
    password: decryptPassword(router.password), // Decrypt when reading
  };
}

async function readConfigFile(): Promise<RouterConfig> {
  const { promises: fs } = await import("fs");
  const path = await import("path");
  const CONFIG_PATH = path.join(process.cwd(), "data", "routers.json");

  try {
    const data = await fs.readFile(CONFIG_PATH, "utf-8");
    return JSON.parse(data) as RouterConfig;
  } catch {
    const defaultConfig: RouterConfig = {
      admin: {
        username: process.env.ADMIN_USERNAME || "admin",
        password: process.env.ADMIN_PASSWORD || "admin",
      },
      routers: [],
    };
    const dataDir = path.dirname(CONFIG_PATH);
    await fs.mkdir(dataDir, { recursive: true });
    await fs.writeFile(CONFIG_PATH, JSON.stringify(defaultConfig, null, 2));
    return defaultConfig;
  }
}

async function writeConfigFile(config: RouterConfig): Promise<void> {
  const { promises: fs } = await import("fs");
  const path = await import("path");
  const CONFIG_PATH = path.join(process.cwd(), "data", "routers.json");
  await fs.mkdir(path.dirname(CONFIG_PATH), { recursive: true });
  await fs.writeFile(CONFIG_PATH, JSON.stringify(config, null, 2));
}

async function getRoutersFromFile(): Promise<MikrotikRouter[]> {
  const config = await readConfigFile();
  return config.routers.map(mapRouterFromFile);
}

async function saveRouterToFile(routers: MikrotikRouter[]): Promise<void> {
  const existing = await readConfigFile();
  const encryptedRouters = routers.map((r) => ({
    ...r,
    password: encryptPassword(r.password),
  }));

  await writeConfigFile({
    admin: existing.admin,
    routers: encryptedRouters,
  });
}

export async function getAdminCredentials(): Promise<{
  username: string;
  password: string;
}> {
  if (isVercel) {
    const row = await prisma.adminConfig.findFirst();
    if (row) {
      return { username: row.username, password: row.password };
    }
    return {
      username: process.env.ADMIN_USERNAME || "admin",
      password: process.env.ADMIN_PASSWORD || "admin",
    };
  }

  const config = await readConfigFile();
  return (
    config.admin || {
      username: process.env.ADMIN_USERNAME || "admin",
      password: process.env.ADMIN_PASSWORD || "admin",
    }
  );
}

export async function updateAdminCredentials(
  username: string,
  password: string,
): Promise<void> {
  const hashedPassword = hashPassword(password);

  if (isVercel) {
    const existing = await prisma.adminConfig.findFirst();
    if (existing) {
      await prisma.adminConfig.update({
        where: { id: existing.id },
        data: { username, password: hashedPassword },
      });
    } else {
      await prisma.adminConfig.create({
        data: { username, password: hashedPassword },
      });
    }
    return;
  }

  const config = await readConfigFile();
  config.admin = { username, password: hashedPassword };
  await writeConfigFile(config);
}

export async function getRouters(): Promise<MikrotikRouter[]> {
  if (isVercel) {
    const rows = await prisma.router.findMany({
      orderBy: { createdAt: "desc" },
    });
    return rows.map(mapRouterFromDB);
  }
  return getRoutersFromFile();
}

export async function getRouter(id: string): Promise<MikrotikRouter | null> {
  if (isVercel) {
    const row = await prisma.router.findUnique({ where: { id } });
    if (!row) return null;
    return mapRouterFromDB(row);
  }
  const routers = await getRoutersFromFile();
  return routers.find((r) => r.id === id) || null;
}

export async function addRouter(
  router: Omit<MikrotikRouter, "id" | "createdAt" | "updatedAt">,
): Promise<MikrotikRouter> {
  if (isVercel) {
    const created = await prisma.router.create({
      data: {
        name: router.name,
        host: router.host,
        port: router.port,
        username: router.username,
        password: encryptPassword(router.password), // Encrypt before saving
        hotspotName: router.hotspotName,
        dnsName: router.dnsName,
        currency: router.currency,
        autoReload: router.autoReload,
      },
    });
    return mapRouterFromDB(created);
  }

  const newRouter: MikrotikRouter = {
    ...router,
    id: `router-${Date.now()}`,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
  const routers = await getRoutersFromFile();
  routers.push(newRouter);
  await saveRouterToFile(routers);
  return newRouter;
}

export async function updateRouter(
  id: string,
  updates: Partial<Omit<MikrotikRouter, "id" | "createdAt">>,
): Promise<MikrotikRouter | null> {
  if (isVercel) {
    try {
      // Encrypt password if being updated
      const dataToUpdate = {
        name: updates.name,
        host: updates.host,
        port: updates.port,
        username: updates.username,
        password: updates.password
          ? encryptPassword(updates.password)
          : undefined,
        hotspotName: updates.hotspotName,
        dnsName: updates.dnsName,
        currency: updates.currency,
        autoReload: updates.autoReload,
      };

      const updated = await prisma.router.update({
        where: { id },
        data: dataToUpdate,
      });
      return mapRouterFromDB(updated);
    } catch {
      return null;
    }
  }

  const routers = await getRoutersFromFile();
  const index = routers.findIndex((r) => r.id === id);
  if (index === -1) return null;

  routers[index] = {
    ...routers[index],
    ...updates,
    updatedAt: new Date().toISOString(),
  };
  await saveRouterToFile(routers);
  return routers[index];
}

export async function deleteRouter(id: string): Promise<boolean> {
  if (isVercel) {
    try {
      await prisma.router.delete({ where: { id } });
      return true;
    } catch {
      return false;
    }
  }

  const routers = await getRoutersFromFile();
  const index = routers.findIndex((r) => r.id === id);
  if (index === -1) return false;

  routers.splice(index, 1);
  await saveRouterToFile(routers);
  return true;
}
