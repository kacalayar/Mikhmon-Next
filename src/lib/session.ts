import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { encryptSessionData, decryptSessionData } from "./crypto";
import { createRouterOSClient } from "./routeros";
import type { RouterOSConfig } from "./routeros";
import { withRateLimit, type RateLimitType } from "./rate-limit";
import { idParamSchema, validateInput } from "./validations";

const SESSION_COOKIE_NAME = "mikhmon_session";
const SESSION_MAX_AGE = 60 * 60 * 24; // 24 hours

export interface RouterSessionData {
  id: string;
  name: string;
  host: string;
  port: number;
  user: string;
  password: string;
  hotspotName?: string;
  currency?: string;
}

/**
 * Save router session to encrypted cookie
 */
export async function setRouterSession(data: RouterSessionData): Promise<void> {
  const cookieStore = await cookies();
  const encrypted = encryptSessionData(data);

  cookieStore.set(SESSION_COOKIE_NAME, encrypted, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: SESSION_MAX_AGE,
    path: "/",
  });
}

/**
 * Get decrypted router session from cookie
 */
export async function getRouterSession(): Promise<RouterSessionData | null> {
  const cookieStore = await cookies();
  const sessionCookie = cookieStore.get(SESSION_COOKIE_NAME);

  if (!sessionCookie?.value) {
    return null;
  }

  return decryptSessionData<RouterSessionData>(sessionCookie.value);
}

/**
 * Clear router session cookie
 */
export async function clearRouterSession(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE_NAME);
}

/**
 * Check if router session exists and is valid
 */
export async function hasValidRouterSession(): Promise<boolean> {
  const session = await getRouterSession();
  return session !== null;
}

/**
 * Get authenticated RouterOS client from session
 * Returns null if no session or connection fails
 */
export async function getAuthenticatedClient() {
  const session = await getRouterSession();

  if (!session) {
    return { client: null, error: "No active session" };
  }

  try {
    const config: RouterOSConfig = {
      host: session.host,
      port: session.port,
      user: session.user,
      password: session.password,
    };

    const client = createRouterOSClient(config);
    const connected = await client.connect();

    if (!connected) {
      return { client: null, error: "Failed to connect to MikroTik" };
    }

    return { client, error: null, session };
  } catch (error) {
    console.error("RouterOS connection error:", error);
    return { client: null, error: "Connection error" };
  }
}

export type RouterOSClientInstance = ReturnType<typeof createRouterOSClient>;

/**
 * Run an API route handler with rate limiting, an authenticated RouterOS client,
 * and guaranteed disconnect() in a finally block.
 */
export async function withRouterClient(
  request: Request,
  limitType: RateLimitType,
  errorMessage: string,
  handler: (ctx: {
    client: RouterOSClientInstance;
    session: RouterSessionData;
    headers: Record<string, string>;
  }) => Promise<NextResponse>,
): Promise<NextResponse> {
  const rateLimit = withRateLimit(limitType)(request);
  if (!rateLimit.allowed) {
    return NextResponse.json(
      { success: false, error: "Too many requests" },
      { status: 429, headers: rateLimit.headers },
    );
  }

  const { client, error, session } = await getAuthenticatedClient();
  if (!client || !session) {
    return NextResponse.json(
      { success: false, error: error || "Unauthorized" },
      { status: 401, headers: rateLimit.headers },
    );
  }

  try {
    return await handler({ client, session, headers: rateLimit.headers });
  } catch (err) {
    console.error(`${errorMessage}:`, err);
    return NextResponse.json(
      { success: false, error: errorMessage },
      { status: 500, headers: rateLimit.headers },
    );
  } finally {
    await client.disconnect().catch(() => {});
  }
}

export async function withRouterDeleteById(
  request: Request,
  removeCommand: string,
  errorMessage: string,
  successMessage: string,
  limitType: RateLimitType = "api",
): Promise<NextResponse> {
  return withRouterClient(
    request,
    limitType,
    errorMessage,
    async ({ client, headers }) => {
      const { searchParams } = new URL(request.url);
      const validation = validateInput(idParamSchema, searchParams.get("id"));
      if (!validation.success) {
        return NextResponse.json(
          { success: false, error: validation.error },
          { status: 400, headers },
        );
      }

      await client.write(removeCommand, [`=.id=${validation.data}`]);
      return NextResponse.json(
        { success: true, message: successMessage },
        { headers },
      );
    },
  );
}
