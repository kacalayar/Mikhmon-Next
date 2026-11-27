import { NextRequest, NextResponse } from "next/server";
import { withRouterClient } from "@/lib/session";
import { validateInput, idParamSchema } from "@/lib/validations";

export async function GET(request: NextRequest) {
  return withRouterClient(
    request,
    "readonly",
    "Failed to get PPP secrets",
    async ({ client, headers }) => {
      const secrets = await client.write("/ppp/secret/print");
      return NextResponse.json({ success: true, data: secrets }, { headers });
    },
  );
}

export async function DELETE(request: NextRequest) {
  return withRouterClient(
    request,
    "api",
    "Failed to delete secret",
    async ({ client, headers }) => {
      const { searchParams } = new URL(request.url);
      const id = searchParams.get("id");

      const validation = validateInput(idParamSchema, id);
      if (!validation.success) {
        return NextResponse.json(
          { success: false, error: validation.error },
          { status: 400, headers },
        );
      }

      await client.write("/ppp/secret/remove", [`=.id=${validation.data}`]);
      return NextResponse.json(
        { success: true, message: "Secret deleted" },
        { headers },
      );
    },
  );
}
