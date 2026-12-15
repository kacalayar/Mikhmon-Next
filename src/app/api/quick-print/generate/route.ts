import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { withRouterClient } from "@/lib/session";

const CHARSETS: Record<string, string> = {
  lower: "abcdefghijklmnopqrstuvwxyz",
  upper: "ABCDEFGHIJKLMNOPQRSTUVWXYZ",
  upplow: "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ",
  mix: "abcdefghijklmnopqrstuvwxyz0123456789",
  mix1: "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789",
  mix2: "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789",
  num: "0123456789",
};

function generateRandomString(length: number, charset: string): string {
  let characters = CHARSETS[charset];
  if (!characters) {
    characters = charset.includes("a")
      ? CHARSETS.lower
      : charset.includes("A")
        ? CHARSETS.upper
        : charset.includes("1") || charset.includes("0")
          ? CHARSETS.num
          : CHARSETS.mix;
  }

  let result = "";
  for (let i = 0; i < length; i++) {
    result += characters.charAt(crypto.randomInt(characters.length));
  }
  return result;
}

function parseDataLimit(dataLimit: string): string | undefined {
  if (!dataLimit || dataLimit === "-") return undefined;
  if (/^\d+$/.test(dataLimit)) return dataLimit;

  const match = dataLimit.match(/^([\d.]+)\s*(B|KB|MB|GB|TB)$/i);
  if (!match) return undefined;

  const value = parseFloat(match[1]);
  const unit = match[2].toUpperCase();
  const multipliers: Record<string, number> = {
    B: 1,
    KB: 1024,
    MB: 1024 * 1024,
    GB: 1024 * 1024 * 1024,
    TB: 1024 * 1024 * 1024 * 1024,
  };

  return String(Math.floor(value * (multipliers[unit] || 1)));
}

export async function POST(request: NextRequest) {
  return withRouterClient(
    request,
    "api",
    "Failed to generate voucher",
    async ({ client, headers }) => {
      const body = await request.json();
      const {
        packageName,
        server,
        profile,
        timeLimit,
        dataLimit,
        validity,
        price,
        prefix = "",
        nameLength = 6,
        character = "num",
        userMode = "vc",
      } = body;

      if (!profile) {
        return NextResponse.json(
          { success: false, error: "Profile is required" },
          { status: 400, headers },
        );
      }

      const len = Math.min(20, Math.max(4, Number(nameLength) || 6));
      const username = `${String(prefix).slice(0, 20)}${generateRandomString(len, String(character))}`;
      const password =
        userMode === "vc" ? username : generateRandomString(len, "num");

      const userParams: string[] = [
        `=name=${username}`,
        `=password=${password}`,
        `=profile=${profile}`,
      ];

      if (server && server !== "all") {
        userParams.push(`=server=${server}`);
      }
      if (timeLimit && timeLimit !== "-") {
        userParams.push(`=limit-uptime=${timeLimit}`);
      }
      const dataLimitBytes = parseDataLimit(dataLimit);
      if (dataLimitBytes) {
        userParams.push(`=limit-bytes-total=${dataLimitBytes}`);
      }

      const comment = `${packageName || "Quick Print"}|${validity || ""}|${price || "0"}`;
      userParams.push(`=comment=${comment}`);

      await client.write("/ip/hotspot/user/add", userParams);

      return NextResponse.json(
        {
          success: true,
          message: "Voucher generated successfully",
          user: {
            username,
            password,
            profile,
            server: server || "all",
            timeLimit: timeLimit || "-",
            dataLimit: dataLimit || "-",
            validity: validity || "-",
            price: price || "0",
          },
        },
        { headers },
      );
    },
  );
}
