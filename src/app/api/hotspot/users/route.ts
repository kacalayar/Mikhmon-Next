import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { withRouterClient } from "@/lib/session";
import { isMikhmonCommentExpired } from "@/lib/mikhmon-scripts";
import {
  validateInput,
  hotspotUserSchema,
  hotspotUserUpdateSchema,
} from "@/lib/validations";

const bulkHotspotUsersSchema = z.object({
  users: z.array(hotspotUserSchema).min(1).max(500),
});

const bulkUserIdsSchema = z.object({
  ids: z.array(z.string().min(1).max(50)).min(1).max(500),
});

const bulkUserActionSchema = bulkUserIdsSchema.extend({
  action: z.enum(["enable", "disable", "reset"]),
});

export async function GET(request: NextRequest) {
  return withRouterClient(
    request,
    "readonly",
    "Failed to get hotspot users",
    async ({ client, headers }) => {
      const { searchParams } = new URL(request.url);
      const profile = searchParams.get("profile");
      const comment = searchParams.get("comment");

      if (profile && profile.length > 100) {
        return NextResponse.json(
          { success: false, error: "Invalid profile parameter" },
          { status: 400, headers },
        );
      }
      if (comment && comment.length > 255) {
        return NextResponse.json(
          { success: false, error: "Invalid comment parameter" },
          { status: 400, headers },
        );
      }

      let filters: string[] | undefined;
      if (profile) {
        filters = [`?profile=${profile}`];
      } else if (comment) {
        filters = [`?comment=${comment}`];
      }

      const users = await client.getHotspotUsers(filters);
      return NextResponse.json({ success: true, data: users }, { headers });
    },
  );
}

export async function POST(request: NextRequest) {
  return withRouterClient(
    request,
    "api",
    "Failed to create user",
    async ({ client, headers }) => {
      const body = await request.json();

      if (body && Array.isArray(body.users)) {
        const bulkValidation = validateInput(bulkHotspotUsersSchema, body);
        if (!bulkValidation.success) {
          return NextResponse.json(
            { success: false, error: bulkValidation.error },
            { status: 400, headers },
          );
        }

        let successCount = 0;
        let failCount = 0;

        for (const u of bulkValidation.data.users) {
          try {
            await client.addHotspotUser({
              ...u,
              disabled: u.disabled ? "true" : undefined,
            });
            successCount++;
          } catch {
            failCount++;
          }
        }

        return NextResponse.json(
          {
            success: successCount > 0,
            data: { successCount, failCount },
            message: `${successCount} users created`,
          },
          { status: successCount > 0 ? 200 : 500, headers },
        );
      }

      const validation = validateInput(hotspotUserSchema, body);
      if (!validation.success) {
        return NextResponse.json(
          { success: false, error: validation.error },
          { status: 400, headers },
        );
      }

      const { disabled, ...rest } = validation.data;
      const result = await client.addHotspotUser({
        ...rest,
        disabled: disabled ? "true" : undefined,
      });

      return NextResponse.json(
        {
          success: true,
          data: { id: result[0]?.ret },
          message: "User created successfully",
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
    "Failed to update user",
    async ({ client, headers }) => {
      const body = await request.json();

      if (body && Array.isArray(body.ids)) {
        const bulkValidation = validateInput(bulkUserActionSchema, body);
        if (!bulkValidation.success) {
          return NextResponse.json(
            { success: false, error: bulkValidation.error },
            { status: 400, headers },
          );
        }

        const { ids, action } = bulkValidation.data;
        for (const id of ids) {
          if (action === "enable") {
            await client.enableHotspotUser(id);
          } else if (action === "disable") {
            await client.disableHotspotUser(id);
          } else {
            await client.resetHotspotUser(id);
          }
        }

        return NextResponse.json(
          {
            success: true,
            message: `${ids.length} users ${action}d successfully`,
          },
          { headers },
        );
      }

      const validation = validateInput(hotspotUserUpdateSchema, body);
      if (!validation.success) {
        return NextResponse.json(
          { success: false, error: validation.error },
          { status: 400, headers },
        );
      }

      const { id, action, ...userData } = validation.data;

      if (action === "enable") {
        await client.enableHotspotUser(id);
      } else if (action === "disable") {
        await client.disableHotspotUser(id);
      } else if (action === "reset") {
        await client.resetHotspotUser(id);
      } else {
        await client.updateHotspotUser(id, userData);
      }

      return NextResponse.json(
        {
          success: true,
          message: action
            ? `User ${action}d successfully`
            : "User updated successfully",
        },
        { headers },
      );
    },
  );
}

export async function DELETE(request: NextRequest) {
  return withRouterClient(
    request,
    "sensitive",
    "Failed to delete user",
    async ({ client, headers }) => {
      const { searchParams } = new URL(request.url);
      const id = searchParams.get("id");
      const comment = searchParams.get("comment");
      const expired = searchParams.get("expired");

      if (!id && !comment && expired !== "true") {
        const body = await request.json().catch(() => null);
        if (body && Array.isArray(body.ids)) {
          const bulkValidation = validateInput(bulkUserIdsSchema, body);
          if (!bulkValidation.success) {
            return NextResponse.json(
              { success: false, error: bulkValidation.error },
              { status: 400, headers },
            );
          }
          for (const targetId of bulkValidation.data.ids) {
            await client.removeHotspotUser(targetId);
          }
          return NextResponse.json(
            {
              success: true,
              data: { deletedCount: bulkValidation.data.ids.length },
              message: `${bulkValidation.data.ids.length} users deleted`,
            },
            { headers },
          );
        }
      }

      if (comment) {
        const users = await client.getHotspotUsers([`?comment=${comment}`]);
        for (const u of users) {
          await client.removeHotspotUser(u[".id"]);
        }
        return NextResponse.json(
          {
            success: true,
            data: { deletedCount: users.length },
            message: `${users.length} users deleted`,
          },
          { headers },
        );
      }

      if (expired === "true") {
        const [clockList, users] = await Promise.all([
          client.write<{ date?: string; time?: string }>("/system/clock/print"),
          client.getHotspotUsers(),
        ]);
        const clock = clockList[0] || {};
        const clockDate = clock.date || "";
        const clockTime = clock.time || "00:00:00";

        let deletedCount = 0;
        for (const u of users) {
          if (isMikhmonCommentExpired(u.comment, clockDate, clockTime)) {
            await client.removeHotspotUser(u[".id"]);
            deletedCount++;
          }
        }
        return NextResponse.json(
          {
            success: true,
            data: { deletedCount },
            message: `${deletedCount} expired users deleted`,
          },
          { headers },
        );
      }

      if (!id || id.length > 50) {
        return NextResponse.json(
          { success: false, error: "Valid User ID is required" },
          { status: 400, headers },
        );
      }

      await client.removeHotspotUser(id);
      return NextResponse.json(
        { success: true, message: "User deleted successfully" },
        { headers },
      );
    },
  );
}
