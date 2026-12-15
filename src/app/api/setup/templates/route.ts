import { NextRequest, NextResponse } from "next/server";
import { requireSetupAuth } from "@/lib/setup-api-helpers";
import { validateInput, customTemplateSchema } from "@/lib/validations";
import {
  createCustomTemplate,
  getAllSetupTemplates,
} from "@/lib/setup-template-store";

export async function GET(request: NextRequest) {
  const guard = await requireSetupAuth(request, "readonly");
  if (!guard.ok) return guard.response;

  try {
    const templates = await getAllSetupTemplates();
    return NextResponse.json(
      { success: true, data: templates },
      { headers: guard.headers },
    );
  } catch (err) {
    console.error("Setup templates GET error:", err);
    return NextResponse.json(
      { success: false, error: "Gagal mengambil daftar template" },
      { status: 500, headers: guard.headers },
    );
  }
}

export async function POST(request: NextRequest) {
  const guard = await requireSetupAuth(request, "api");
  if (!guard.ok) return guard.response;

  try {
    const body = await request.json();
    const validation = validateInput(customTemplateSchema, body);
    if (!validation.success) {
      return NextResponse.json(
        { success: false, error: validation.error },
        { status: 400, headers: guard.headers },
      );
    }

    const created = await createCustomTemplate(validation.data);
    return NextResponse.json(
      {
        success: true,
        data: created,
        message: "Custom template berhasil disimpan",
      },
      { status: 201, headers: guard.headers },
    );
  } catch (err) {
    console.error("Setup templates POST error:", err);
    return NextResponse.json(
      { success: false, error: "Gagal menyimpan custom template" },
      { status: 500, headers: guard.headers },
    );
  }
}
