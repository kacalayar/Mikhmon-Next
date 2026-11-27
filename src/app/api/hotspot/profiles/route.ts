import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { withRouterClient, type RouterOSClientInstance } from "@/lib/session";
import { validateInput, hotspotProfileSchema } from "@/lib/validations";
import { buildProfileScripts } from "@/lib/mikhmon-scripts";

const profileUpdateSchema = z.object({
  id: z.string().min(1, "Profile ID is required"),
  name: z.string().min(1).max(100).optional(),
  "address-pool": z.string().max(100).optional(),
  "shared-users": z.string().max(10).optional(),
  "rate-limit": z.string().max(100).optional(),
  "session-timeout": z.string().max(50).optional(),
  "idle-timeout": z.string().max(50).optional(),
  "keepalive-timeout": z.string().max(50).optional(),
  "parent-queue": z.string().max(100).optional(),
  expmode: z.enum(["0", "rem", "ntf", "remc", "ntfc"]).optional(),
  validity: z.string().max(50).optional(),
  price: z.string().max(50).optional(),
  sellingPrice: z.string().max(50).optional(),
  lockUser: z.enum(["Enable", "Disable"]).optional(),
});

async function syncProfileScheduler(
  client: RouterOSClientInstance,
  profileName: string,
  scripts: ReturnType<typeof buildProfileScripts>,
) {
  const existing = await client.write<{ ".id": string }>(
    "/system/scheduler/print",
    [`?name=${profileName}`],
  );
  const existingId = existing[0]?.[".id"];

  if (scripts.schedulerEvent) {
    if (existingId) {
      await client.write("/system/scheduler/set", [
        `=.id=${existingId}`,
        `=name=${profileName}`,
        `=start-time=${scripts.schedulerStartTime}`,
        `=interval=${scripts.schedulerInterval}`,
        `=on-event=${scripts.schedulerEvent}`,
        "=disabled=no",
        `=comment=Monitor Profile ${profileName}`,
      ]);
    } else {
      await client.write("/system/scheduler/add", [
        `=name=${profileName}`,
        `=start-time=${scripts.schedulerStartTime}`,
        `=interval=${scripts.schedulerInterval}`,
        `=on-event=${scripts.schedulerEvent}`,
        "=disabled=no",
        `=comment=Monitor Profile ${profileName}`,
      ]);
    }
  } else if (existingId) {
    await client.write("/system/scheduler/remove", [`=.id=${existingId}`]);
  }
}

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

      const {
        expmode,
        validity,
        price,
        sellingPrice,
        lockUser,
        ...routerProfile
      } = validation.data;

      const scripts = buildProfileScripts({
        name: routerProfile.name,
        expMode: expmode,
        validity,
        price,
        sellingPrice,
        lockUser,
      });

      const result = await client.addHotspotUserProfile({
        ...routerProfile,
        ...(scripts.onLogin
          ? { "on-login": scripts.onLogin, "status-autorefresh": "1m" }
          : {}),
      });

      if (scripts.schedulerEvent) {
        await syncProfileScheduler(client, routerProfile.name, scripts);
      }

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

      const {
        id,
        expmode,
        validity,
        price,
        sellingPrice,
        lockUser,
        ...profileData
      } = validation.data;

      if (expmode && expmode !== "0" && !validity?.trim()) {
        return NextResponse.json(
          {
            success: false,
            error: "Validity is required when Expired Mode is enabled",
          },
          { status: 400, headers },
        );
      }

      let profileName = profileData.name;
      if (expmode !== undefined) {
        if (!profileName) {
          const all = await client.getHotspotUserProfiles();
          profileName = all.find((p) => p[".id"] === id)?.name;
        }
        if (profileName) {
          const scripts = buildProfileScripts({
            name: profileName,
            expMode: expmode,
            validity,
            price,
            sellingPrice,
            lockUser,
          });
          await client.updateHotspotUserProfile(id, {
            ...profileData,
            "on-login": scripts.onLogin,
            ...(scripts.onLogin ? { "status-autorefresh": "1m" } : {}),
          });
          await syncProfileScheduler(client, profileName, scripts);
        } else {
          await client.updateHotspotUserProfile(id, profileData);
        }
      } else {
        await client.updateHotspotUserProfile(id, profileData);
      }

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

      const profiles = await client.getHotspotUserProfiles();
      const target = profiles.find((p) => p[".id"] === id);

      await client.removeHotspotUserProfile(id);

      if (target?.name) {
        const schedulers = await client.write<{ ".id": string }>(
          "/system/scheduler/print",
          [`?name=${target.name}`],
        );
        for (const sch of schedulers) {
          await client.write("/system/scheduler/remove", [
            `=.id=${sch[".id"]}`,
          ]);
        }
      }

      return NextResponse.json(
        { success: true, message: "Profile deleted successfully" },
        { headers },
      );
    },
  );
}
