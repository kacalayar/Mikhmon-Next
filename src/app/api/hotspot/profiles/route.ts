import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { withRouterClient } from "@/lib/session";
import { validateInput, hotspotProfileSchema } from "@/lib/validations";

const profileUpdateSchema = z
  .object({
    id: z.string().min(1, "Profile ID is required"),
  })
  .merge(hotspotProfileSchema.partial());

export async function GET(request: Request) {
  return withRouterClient(
    request,
    "readonly",
    "Failed to get hotspot profiles",
    async ({ client, headers }) => {
      const profiles = await client.getHotspotUserProfiles();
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
    "Failed to create profile",
    async ({ client, headers }) => {
      const body = await request.json();
      const validation = validateInput(hotspotProfileSchema, body);
      if (!validation.success) {
        return NextResponse.json(
          { success: false, error: validation.error },
          { status: 400, headers },
        );
      }

      const result = await client.addHotspotUserProfile(validation.data);
      return NextResponse.json(
        {
          success: true,
          data: { id: result[0]?.ret },
          message: "Profile created successfully",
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
    "Failed to update profile",
    async ({ client, headers }) => {
      const body = await request.json();
      const validation = validateInput(profileUpdateSchema, body);
      if (!validation.success) {
        return NextResponse.json(
          { success: false, error: validation.error },
          { status: 400, headers },
        );
      }

      const { id, ...profileData } = validation.data;
      await client.updateHotspotUserProfile(id, profileData);
      return NextResponse.json(
        { success: true, message: "Profile updated successfully" },
        { headers },
      );
    },
  );
}

export async function DELETE(request: NextRequest) {
  return withRouterClient(
    request,
    "sensitive",
    "Failed to delete profile",
    async ({ client, headers }) => {
      const { searchParams } = new URL(request.url);
      const id = searchParams.get("id");

      if (!id || id.length > 50) {
        return NextResponse.json(
          { success: false, error: "Valid Profile ID is required" },
          { status: 400, headers },
        );
      }

      await client.removeHotspotUserProfile(id);
      return NextResponse.json(
        { success: true, message: "Profile deleted successfully" },
        { headers },
      );
    },
  );
}
