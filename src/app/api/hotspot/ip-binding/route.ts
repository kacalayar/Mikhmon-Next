import { NextRequest, NextResponse } from "next/server";
import { withRouterClient } from "@/lib/session";
import {
  validateInput,
  idParamSchema,
  ipBindingActionSchema,
  ipBindingSchema,
} from "@/lib/validations";

export async function GET(request: NextRequest) {
  return withRouterClient(
    request,
    "readonly",
    "Failed to get IP bindings",
    async ({ client, headers }) => {
      const bindings = await client.write("/ip/hotspot/ip-binding/print");
      return NextResponse.json(
        { success: true, data: bindings },
        { headers },
      );
    },
  );
}

export async function POST(request: NextRequest) {
  return withRouterClient(
    request,
    "api",
    "Failed to create binding",
    async ({ client, headers }) => {
      const body = await request.json();
      const validation = validateInput(ipBindingSchema, body);
      if (!validation.success) {
        return NextResponse.json(
          { success: false, error: validation.error },
          { status: 400, headers },
        );
      }

      const data = validation.data;
      if (!data["mac-address"] && !data.address) {
        return NextResponse.json(
          { success: false, error: "MAC Address or Address is required" },
          { status: 400, headers },
        );
      }

      const result = await client.addHotspotIpBinding({
        ...data,
        server: data.server && data.server !== "all" ? data.server : undefined,
      });

      return NextResponse.json(
        {
          success: true,
          data: { id: result[0]?.ret },
          message: "IP Binding created successfully",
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
    "Failed to update binding",
    async ({ client, headers }) => {
      const body = await request.json();
      const validation = validateInput(ipBindingActionSchema, body);
      if (!validation.success) {
        return NextResponse.json(
          { success: false, error: validation.error },
          { status: 400, headers },
        );
      }

      const { id, action } = validation.data;
      const disabled = action === "disable" ? "yes" : "no";
      await client.write("/ip/hotspot/ip-binding/set", [
        `=.id=${id}`,
        `=disabled=${disabled}`,
      ]);

      return NextResponse.json(
        { success: true, message: `Binding ${action}d successfully` },
        { headers },
      );
    },
  );
}

export async function DELETE(request: NextRequest) {
  return withRouterClient(
    request,
    "api",
    "Failed to delete binding",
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

      await client.write("/ip/hotspot/ip-binding/remove", [
        `=.id=${validation.data}`,
      ]);
      return NextResponse.json(
        { success: true, message: "Binding deleted" },
        { headers },
      );
    },
  );
}
