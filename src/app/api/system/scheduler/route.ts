import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { withRouterClient } from "@/lib/session";
import { validateInput, idParamSchema } from "@/lib/validations";

const schedulerCreateSchema = z.object({
  name: z.string().min(1, "Name is required").max(100),
  "start-date": z.string().max(30).optional(),
  "start-time": z.string().max(30).optional(),
  interval: z.string().min(1, "Interval is required").max(30),
  "on-event": z.string().min(1, "On-event script is required").max(4000),
  comment: z.string().max(255).optional(),
});

const schedulerActionSchema = z.object({
  id: z.string().min(1, "Scheduler ID is required"),
  action: z.enum(["enable", "disable"]),
});

export async function GET(request: NextRequest) {
  return withRouterClient(
    request,
    "readonly",
    "Failed to get schedulers",
    async ({ client, headers }) => {
      const schedulers = await client.write("/system/scheduler/print");
      return NextResponse.json(
        { success: true, data: schedulers },
        { headers },
      );
    },
  );
}

export async function POST(request: NextRequest) {
  return withRouterClient(
    request,
    "api",
    "Failed to create scheduler",
    async ({ client, headers }) => {
      const body = await request.json();
      const validation = validateInput(schedulerCreateSchema, body);
      if (!validation.success) {
        return NextResponse.json(
          { success: false, error: validation.error },
          { status: 400, headers },
        );
      }

      const params = Object.entries(validation.data)
        .filter(([, v]) => v !== undefined && v !== "")
        .map(([k, v]) => `=${k}=${v}`);

      await client.write("/system/scheduler/add", params);
      return NextResponse.json(
        { success: true, message: "Scheduler created" },
        { headers },
      );
    },
  );
}

export async function PUT(request: NextRequest) {
  return withRouterClient(
    request,
    "api",
    "Failed to update scheduler",
    async ({ client, headers }) => {
      const body = await request.json();
      const validation = validateInput(schedulerActionSchema, body);
      if (!validation.success) {
        return NextResponse.json(
          { success: false, error: validation.error },
          { status: 400, headers },
        );
      }

      const { id, action } = validation.data;
      await client.write(`/system/scheduler/${action}`, [`=.id=${id}`]);
      return NextResponse.json(
        { success: true, message: `Scheduler ${action}d` },
        { headers },
      );
    },
  );
}

export async function DELETE(request: NextRequest) {
  return withRouterClient(
    request,
    "api",
    "Failed to delete scheduler",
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

      await client.write("/system/scheduler/remove", [
        `=.id=${validation.data}`,
      ]);
      return NextResponse.json(
        { success: true, message: "Scheduler deleted" },
        { headers },
      );
    },
  );
}
