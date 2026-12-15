import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { withRouterClient } from "@/lib/session";
import { validateInput, idParamSchema } from "@/lib/validations";

const pppProfileSchema = z.object({
  name: z.string().min(1, "Name is required").max(100),
  "local-address": z.string().max(50).optional(),
  "remote-address": z.string().max(50).optional(),
  "rate-limit": z.string().max(100).optional(),
  "session-timeout": z.string().max(50).optional(),
});

export async function GET(request: NextRequest) {
  return withRouterClient(
    request,
    "readonly",
    "Failed to get PPP profiles",
    async ({ client, headers }) => {
      const profiles = await client.write("/ppp/profile/print");
      return NextResponse.json(
        { success: true, data: profiles },
        { headers },
      );
    },
  );
}

export async function POST(request: NextRequest) {
  return withRouterClient(
    request,
    "api",
    "Failed to create PPP profile",
    async ({ client, headers }) => {
      const body = await request.json();
      const validation = validateInput(pppProfileSchema, body);
      if (!validation.success) {
        return NextResponse.json(
          { success: false, error: validation.error },
          { status: 400, headers },
        );
      }

      const result = await client.addPppProfile(validation.data);
      return NextResponse.json(
        {
          success: true,
          data: { id: result[0]?.ret },
          message: "PPP profile created",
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
    "Failed to delete PPP profile",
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

      await client.removePppProfile(validation.data);
      return NextResponse.json(
        { success: true, message: "PPP profile deleted" },
        { headers },
      );
    },
  );
}
