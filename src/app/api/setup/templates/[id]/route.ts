import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { withRateLimit } from "@/lib/rate-limit";
import { isBuiltInTemplateId } from "@/lib/setup-presets";
import {
  deleteCustomTemplate,
  updateCustomTemplate,
} from "@/lib/setup-template-store";
import {
  customTemplateUpdateSchema,
  validateInput,
} from "@/lib/validations";

const checkWriteRateLimit = withRateLimit("api");
const checkSensitiveRateLimit = withRateLimit("sensitive");

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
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
    const { id } = await params;
    if (!id || isBuiltInTemplateId(id)) {
      return NextResponse.json(
        { success: false, error: "Template bawaan tidak dapat diubah" },
        { status: 400, headers: rateLimit.headers },
      );
    }

    const body = await request.json();
    const validation = validateInput(customTemplateUpdateSchema, body);
    if (!validation.success) {
      return NextResponse.json(
        { success: false, error: validation.error },
        { status: 400, headers: rateLimit.headers },
      );
    }

    const updated = await updateCustomTemplate(id, validation.data);
    if (!updated) {
      return NextResponse.json(
        { success: false, error: "Template tidak ditemukan" },
        { status: 404, headers: rateLimit.headers },
      );
    }

    return NextResponse.json(
      { success: true, data: updated },
      { headers: rateLimit.headers },
    );
  } catch (err) {
    console.error("Setup templates PUT error:", err);
    return NextResponse.json(
      { success: false, error: "Gagal memperbarui template" },
      { status: 500, headers: rateLimit.headers },
    );
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const rateLimit = checkSensitiveRateLimit(request);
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
    const { id } = await params;
    if (!id || isBuiltInTemplateId(id)) {
      return NextResponse.json(
        { success: false, error: "Template bawaan tidak dapat dihapus" },
        { status: 400, headers: rateLimit.headers },
      );
    }

    const deleted = await deleteCustomTemplate(id);
    if (!deleted) {
      return NextResponse.json(
        { success: false, error: "Template tidak ditemukan" },
        { status: 404, headers: rateLimit.headers },
      );
    }

    return NextResponse.json(
      { success: true, message: "Template berhasil dihapus" },
      { headers: rateLimit.headers },
    );
  } catch (err) {
    console.error("Setup templates DELETE error:", err);
    return NextResponse.json(
      { success: false, error: "Gagal menghapus template" },
      { status: 500, headers: rateLimit.headers },
    );
  }
}
