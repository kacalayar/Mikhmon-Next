import { NextRequest, NextResponse } from "next/server";
import { requireSetupAuth } from "@/lib/setup-api-helpers";
import { isBuiltInTemplateId } from "@/lib/setup-presets";
import {
  deleteCustomTemplate,
  updateCustomTemplate,
} from "@/lib/setup-template-store";
import {
  customTemplateUpdateSchema,
  validateInput,
} from "@/lib/validations";

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const guard = await requireSetupAuth(request, "api");
  if (!guard.ok) return guard.response;

  try {
    const { id } = await params;
    if (!id || isBuiltInTemplateId(id)) {
      return NextResponse.json(
        { success: false, error: "Template bawaan tidak dapat diubah" },
        { status: 400, headers: guard.headers },
      );
    }

    const body = await request.json();
    const validation = validateInput(customTemplateUpdateSchema, body);
    if (!validation.success) {
      return NextResponse.json(
        { success: false, error: validation.error },
        { status: 400, headers: guard.headers },
      );
    }

    const updated = await updateCustomTemplate(id, validation.data);
    if (!updated) {
      return NextResponse.json(
        { success: false, error: "Template tidak ditemukan" },
        { status: 404, headers: guard.headers },
      );
    }

    return NextResponse.json(
      { success: true, data: updated },
      { headers: guard.headers },
    );
  } catch (err) {
    console.error("Setup templates PUT error:", err);
    return NextResponse.json(
      { success: false, error: "Gagal memperbarui template" },
      { status: 500, headers: guard.headers },
    );
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const guard = await requireSetupAuth(request, "sensitive");
  if (!guard.ok) return guard.response;

  try {
    const { id } = await params;
    if (!id || isBuiltInTemplateId(id)) {
      return NextResponse.json(
        { success: false, error: "Template bawaan tidak dapat dihapus" },
        { status: 400, headers: guard.headers },
      );
    }

    const deleted = await deleteCustomTemplate(id);
    if (!deleted) {
      return NextResponse.json(
        { success: false, error: "Template tidak ditemukan" },
        { status: 404, headers: guard.headers },
      );
    }

    return NextResponse.json(
      { success: true, message: "Template berhasil dihapus" },
      { headers: guard.headers },
    );
  } catch (err) {
    console.error("Setup templates DELETE error:", err);
    return NextResponse.json(
      { success: false, error: "Gagal menghapus template" },
      { status: 500, headers: guard.headers },
    );
  }
}
