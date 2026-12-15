import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { withRateLimit } from "@/lib/rate-limit";
import { validateInput } from "@/lib/validations";

const checkRead = withRateLimit("readonly");
const checkWrite = withRateLimit("api");

interface AssetsStore {
  templates: Record<string, string>;
  logos: { name: string; url: string }[];
}

async function getAssetsPath() {
  const path = await import("path");
  return path.join(process.cwd(), "data", "assets.json");
}

async function readAssets(): Promise<AssetsStore> {
  const { promises: fs } = await import("fs");
  const filePath = await getAssetsPath();
  try {
    const raw = await fs.readFile(filePath, "utf-8");
    const parsed = JSON.parse(raw) as Partial<AssetsStore>;
    return {
      templates: parsed.templates || {},
      logos: parsed.logos || [],
    };
  } catch {
    return { templates: {}, logos: [] };
  }
}

async function writeAssets(store: AssetsStore): Promise<void> {
  const { promises: fs } = await import("fs");
  const path = await import("path");
  const filePath = await getAssetsPath();
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  await fs.writeFile(filePath, JSON.stringify(store, null, 2));
}

const assetUpdateSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("template"),
    key: z.enum(["default", "thermal", "small"]),
    code: z.string().max(20000),
  }),
  z.object({
    kind: z.literal("logo"),
    name: z.string().min(1).max(120),
    url: z
      .string()
      .max(3_000_000)
      .refine((v) => v.startsWith("data:image/"), "Invalid image data URL"),
  }),
]);

export async function GET(request: Request) {
  const rate = checkRead(request);
  if (!rate.allowed) {
    return NextResponse.json(
      { success: false, error: "Too many requests" },
      { status: 429, headers: rate.headers },
    );
  }
  const session = await auth();
  if (!session) {
    return NextResponse.json(
      { success: false, error: "Unauthorized" },
      { status: 401, headers: rate.headers },
    );
  }

  const assets = await readAssets();
  return NextResponse.json(
    { success: true, data: assets },
    { headers: rate.headers },
  );
}

export async function POST(request: Request) {
  const rate = checkWrite(request);
  if (!rate.allowed) {
    return NextResponse.json(
      { success: false, error: "Too many requests" },
      { status: 429, headers: rate.headers },
    );
  }
  const session = await auth();
  if (!session) {
    return NextResponse.json(
      { success: false, error: "Unauthorized" },
      { status: 401, headers: rate.headers },
    );
  }

  try {
    const body = await request.json();
    const validation = validateInput(assetUpdateSchema, body);
    if (!validation.success) {
      return NextResponse.json(
        { success: false, error: validation.error },
        { status: 400, headers: rate.headers },
      );
    }

    const store = await readAssets();
    const payload = validation.data;
    if (payload.kind === "template") {
      store.templates[payload.key] = payload.code;
    } else {
      store.logos = [
        ...store.logos.filter((l) => l.name !== payload.name),
        { name: payload.name, url: payload.url },
      ];
    }
    await writeAssets(store);

    return NextResponse.json(
      { success: true, data: store },
      { headers: rate.headers },
    );
  } catch (error) {
    console.error("Failed to save asset:", error);
    return NextResponse.json(
      { success: false, error: "Failed to save asset" },
      { status: 500, headers: rate.headers },
    );
  }
}

export async function DELETE(request: Request) {
  const rate = checkWrite(request);
  if (!rate.allowed) {
    return NextResponse.json(
      { success: false, error: "Too many requests" },
      { status: 429, headers: rate.headers },
    );
  }
  const session = await auth();
  if (!session) {
    return NextResponse.json(
      { success: false, error: "Unauthorized" },
      { status: 401, headers: rate.headers },
    );
  }

  const { searchParams } = new URL(request.url);
  const logoName = searchParams.get("logo");
  if (!logoName) {
    return NextResponse.json(
      { success: false, error: "Logo name is required" },
      { status: 400, headers: rate.headers },
    );
  }

  try {
    const store = await readAssets();
    store.logos = store.logos.filter((l) => l.name !== logoName);
    await writeAssets(store);
    return NextResponse.json(
      { success: true, data: store },
      { headers: rate.headers },
    );
  } catch {
    return NextResponse.json(
      { success: false, error: "Failed to delete logo" },
      { status: 500, headers: rate.headers },
    );
  }
}
