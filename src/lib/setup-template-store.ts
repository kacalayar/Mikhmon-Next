import type { Prisma } from "@prisma/client";
import { prisma } from "./prisma";
import { sanitizeSetupConfigForTemplate } from "./network-utils";
import {
  BUILT_IN_SETUP_TEMPLATES,
  isBuiltInTemplateId,
} from "./setup-presets";
import type {
  SetupConfig,
  SetupTemplate,
  SetupTemplateCategory,
} from "@/types/setup";

const useDatabase = Boolean(
  process.env.VERCEL === "1" ||
    process.env.DATABASE_URL ||
    process.env.POSTGRES_PRISMA_URL ||
    process.env.POSTGRES_URL,
);

interface TemplateFileStore {
  templates: SetupTemplate[];
}

function mapTemplateFromDb(row: {
  id: string;
  name: string;
  description: string;
  category: string;
  config: unknown;
  createdAt: Date;
  updatedAt: Date;
}): SetupTemplate {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    category: (row.category as SetupTemplateCategory) || "custom",
    isBuiltIn: false,
    config: sanitizeSetupConfigForTemplate(row.config as SetupConfig),
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

async function getTemplatesFilePath(): Promise<string> {
  const path = await import("path");
  return path.join(process.cwd(), "data", "setup-templates.json");
}

async function readTemplatesFromFile(): Promise<SetupTemplate[]> {
  const { promises: fs } = await import("fs");
  const path = await import("path");
  const filePath = await getTemplatesFilePath();

  try {
    const raw = await fs.readFile(filePath, "utf-8");
    const parsed = JSON.parse(raw) as TemplateFileStore;
    const list = Array.isArray(parsed?.templates) ? parsed.templates : [];
    return list.map((tpl) => ({
      ...tpl,
      isBuiltIn: false,
      config: sanitizeSetupConfigForTemplate(tpl.config),
    }));
  } catch {
    const dir = path.dirname(filePath);
    await fs.mkdir(dir, { recursive: true });
    await fs.writeFile(
      filePath,
      JSON.stringify({ templates: [] } satisfies TemplateFileStore, null, 2),
    );
    return [];
  }
}

async function writeTemplatesToFile(
  templates: SetupTemplate[],
): Promise<void> {
  const { promises: fs } = await import("fs");
  const path = await import("path");
  const filePath = await getTemplatesFilePath();
  await fs.mkdir(path.dirname(filePath), { recursive: true });

  const sanitized = templates.map((tpl) => ({
    ...tpl,
    isBuiltIn: false,
    config: sanitizeSetupConfigForTemplate(tpl.config),
  }));

  await fs.writeFile(
    filePath,
    JSON.stringify({ templates: sanitized } satisfies TemplateFileStore, null, 2),
  );
}

export async function getCustomTemplates(): Promise<SetupTemplate[]> {
  if (useDatabase) {
    const rows = await prisma.setupTemplate.findMany({
      orderBy: { createdAt: "desc" },
    });
    return rows.map(mapTemplateFromDb);
  }
  return readTemplatesFromFile();
}

export async function getAllSetupTemplates(): Promise<SetupTemplate[]> {
  try {
    const custom = await getCustomTemplates();
    return [...BUILT_IN_SETUP_TEMPLATES, ...custom];
  } catch (err) {
    console.warn("Failed to load custom templates, returning built-in presets only:", err);
    return [...BUILT_IN_SETUP_TEMPLATES];
  }
}

export async function createCustomTemplate(input: {
  name: string;
  description?: string;
  category?: SetupTemplateCategory;
  config: SetupConfig;
}): Promise<SetupTemplate> {
  const cleanConfig = sanitizeSetupConfigForTemplate(input.config);

  if (useDatabase) {
    const created = await prisma.setupTemplate.create({
      data: {
        name: input.name,
        description: input.description || "",
        category: input.category || "custom",
        config: cleanConfig as unknown as Prisma.InputJsonValue,
      },
    });
    return mapTemplateFromDb(created);
  }

  const now = new Date().toISOString();
  const newTemplate: SetupTemplate = {
    id: `custom-${Date.now()}`,
    name: input.name,
    description: input.description || "",
    category: input.category || "custom",
    isBuiltIn: false,
    config: cleanConfig,
    createdAt: now,
    updatedAt: now,
  };

  const existing = await readTemplatesFromFile();
  existing.unshift(newTemplate);
  await writeTemplatesToFile(existing);
  return newTemplate;
}

export async function updateCustomTemplate(
  id: string,
  updates: {
    name?: string;
    description?: string;
    category?: SetupTemplateCategory;
    config?: SetupConfig;
  },
): Promise<SetupTemplate | null> {
  if (isBuiltInTemplateId(id)) {
    return null;
  }

  const cleanConfig = updates.config
    ? sanitizeSetupConfigForTemplate(updates.config)
    : undefined;

  if (useDatabase) {
    try {
      const updated = await prisma.setupTemplate.update({
        where: { id },
        data: {
          ...(updates.name !== undefined ? { name: updates.name } : {}),
          ...(updates.description !== undefined
            ? { description: updates.description }
            : {}),
          ...(updates.category !== undefined
            ? { category: updates.category }
            : {}),
          ...(cleanConfig !== undefined
            ? { config: cleanConfig as unknown as Prisma.InputJsonValue }
            : {}),
        },
      });
      return mapTemplateFromDb(updated);
    } catch {
      return null;
    }
  }

  const list = await readTemplatesFromFile();
  const idx = list.findIndex((t) => t.id === id);
  if (idx === -1) return null;

  list[idx] = {
    ...list[idx],
    ...(updates.name !== undefined ? { name: updates.name } : {}),
    ...(updates.description !== undefined
      ? { description: updates.description }
      : {}),
    ...(updates.category !== undefined ? { category: updates.category } : {}),
    ...(cleanConfig !== undefined ? { config: cleanConfig } : {}),
    updatedAt: new Date().toISOString(),
  };

  await writeTemplatesToFile(list);
  return list[idx];
}

export async function deleteCustomTemplate(id: string): Promise<boolean> {
  if (isBuiltInTemplateId(id)) {
    return false;
  }

  if (useDatabase) {
    try {
      await prisma.setupTemplate.delete({ where: { id } });
      return true;
    } catch {
      return false;
    }
  }

  const list = await readTemplatesFromFile();
  const idx = list.findIndex((t) => t.id === id);
  if (idx === -1) return false;

  list.splice(idx, 1);
  await writeTemplatesToFile(list);
  return true;
}
