import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { withRouterClient } from "@/lib/session";
import { validateInput, idParamSchema, pppSecretSchema } from "@/lib/validations";

const secretUpdateSchema = z.object({
  id: z.string().min(1, "Secret ID is required"),
  action: z.enum(["enable", "disable"]).optional(),
  name: z.string().max(100).optional(),
  password: z.string().max(255).optional(),
  service: z.string().max(50).optional(),
  profile: z.string().max(100).optional(),
  "local-address": z.string().max(50).optional(),
  "remote-address": z.string().max(50).optional(),
  comment: z.string().max(255).optional(),
});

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

export async function POST(request: NextRequest) {
  return withRouterClient(
    request,
    "api",
    "Failed to create PPP secret",
    async ({ client, headers }) => {
      const body = await request.json();
      const validation = validateInput(pppSecretSchema, body);
      if (!validation.success) {
        return NextResponse.json(
          { success: false, error: validation.error },
          { status: 400, headers },
        );
      }

      const result = await client.addPppSecret(validation.data);
      return NextResponse.json(
        {
          success: true,
          data: { id: result[0]?.ret },
          message: "PPP secret created",
        },
        { headers },
      );
    },
  );
}

export async function PUT(request: NextRequest) {
  return withRouterClient(
    request,
    "api",
    "Failed to update PPP secret",
    async ({ client, headers }) => {
      const body = await request.json();
      const validation = validateInput(secretUpdateSchema, body);
      if (!validation.success) {
        return NextResponse.json(
          { success: false, error: validation.error },
          { status: 400, headers },
        );
      }

      const { id, action, ...rest } = validation.data;
      if (action === "enable") {
        await client.enablePppSecret(id);
      } else if (action === "disable") {
        await client.disablePppSecret(id);
      } else {
        await client.updatePppSecret(id, rest);
      }

      return NextResponse.json(
        {
          success: true,
          message: action ? `Secret ${action}d` : "Secret updated",
        },
        { headers },
      );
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
