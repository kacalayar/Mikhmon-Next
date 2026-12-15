import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { updateAdminCredentials } from "@/lib/router-config";
import { validateInput } from "@/lib/validations";
import { withRateLimit } from "@/lib/rate-limit";

const checkSensitiveRateLimit = withRateLimit("sensitive");

const adminUpdateSchema = z.object({
  username: z.string().min(1, "Username is required").max(100),
  password: z.string().min(4, "Password must be at least 4 characters").max(255),
});

export async function PUT(request: Request) {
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
    const body = await request.json();
    const validation = validateInput(adminUpdateSchema, body);
    if (!validation.success) {
      return NextResponse.json(
        { success: false, error: validation.error },
        { status: 400, headers: rateLimit.headers },
      );
    }

    await updateAdminCredentials(
      validation.data.username,
      validation.data.password,
    );

    return NextResponse.json(
      {
        success: true,
        requireRelogin: true,
        message: "Admin credentials updated",
      },
      { headers: rateLimit.headers },
    );
  } catch (error) {
    console.error("Failed to update admin:", error);
    return NextResponse.json(
      { success: false, error: "Failed to update admin" },
      { status: 500, headers: rateLimit.headers },
    );
  }
}
