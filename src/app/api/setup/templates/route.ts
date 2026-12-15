import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { withRateLimit } from "@/lib/rate-limit";
import { validateInput, customTemplateSchema } from "@/lib/validations";
import {
  createCustomTemplate,
  getAllSetupTemplates,
} from "@/lib/setup-template-store";

const checkReadRateLimit = withRateLimit("readonly");
const checkWriteRateLimit = withRateLimit("api");

export async function GET(request: NextRequest) {
  const rateLimit = checkReadRateLimit(request);
  if (!rateLimit.allowed) {
    return NextResponse.json(
      { success: false, error: "Too many requests" },
      { status: 429, headers: rateLimit.headers },
    );
  }

  const session = await auth();
  if (!session) {
    return NextResponse.json(
      { success: false, error: "Unauthorized" },
      { status: 401, headers: rateLimit.headers },
    );
  }

  try {
    const templates = await getAllSetupTemplates();
    return NextResponse.json(
      { success: true, data: templates },
      { headers: rateLimit.headers },
    );
  } catch (err) {
    console.error("Setup templates GET error:", err);
    return NextResponse.json(
      { success: false, error: "Gagal mengambil daftar template" },
      { status: 500, headers: rateLimit.headers },
    );
  }
}

export async function POST(request: NextRequest) {
  const rateLimit = checkWriteRateLimit(request);
  if (!rateLimit.allowed) {
    return NextResponse.json(
      { success: false, error: "Too many requests" },
      { status: 429, headers: rateLimit.headers },
    );
  }

  const session = await auth();
  if (!session) {
    return NextResponse.json(
      { success: false, error: "Unauthorized" },
      { status: 401, headers: rateLimit.headers },
    );
  }

  try {
    const body = await request.json();
    const validation = validateInput(customTemplateSchema, body);
    if (!validation.success) {
      return NextResponse.json(
        { success: false, error: validation.error },
        { status: 400, headers: rateLimit.headers },
      );
    }

    const created = await createCustomTemplate(validation.data);
    return NextResponse.json(
      {
        success: true,
        data: created,
        message: "Custom template berhasil disimpan",
      },
      { status: 201, headers: rateLimit.headers },
    );
  } catch (err) {
    console.error("Setup templates POST error:", err);
    return NextResponse.json(
      { success: false, error: "Gagal menyimpan custom template" },
      { status: 500, headers: rateLimit.headers },
    );
  }
}
