import { describe, it, beforeEach } from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import {
  encrypt,
  decrypt,
  hashPassword,
  verifyPassword,
  encryptSessionData,
  decryptSessionData,
} from "../crypto.ts";
import { checkRateLimit, RATE_LIMIT_CONFIGS } from "../rate-limit.ts";
import {
  validateInput,
  routerSchema,
  routerUpdateSchema,
  hotspotUserSchema,
  hotspotProfileSchema,
} from "../validations.ts";
import {
  buildProfileScripts,
  parseProfileOnLogin,
  computeIncomeSummary,
  isMikhmonCommentExpired,
  formatUsersAsScript,
  formatUsersAsCsv,
} from "../mikhmon-scripts.ts";
import { escapeHtml } from "../utils.ts";

describe("crypto utilities", () => {
  beforeEach(() => {
    process.env.AUTH_SECRET = "test-secret-key-for-unit-tests-1234";
  });

  it("encrypts and decrypts strings using v2 HKDF format", () => {
    const encrypted = encrypt("mikrotik-pass-123");
    assert.ok(encrypted.startsWith("v2:"));
    assert.equal(decrypt(encrypted), "mikrotik-pass-123");
  });

  it("decrypts legacy SHA-256 format", () => {
    const key = crypto
      .createHash("sha256")
      .update(process.env.AUTH_SECRET!)
      .digest();
    const salt = crypto.randomBytes(32);
    const iv = crypto.randomBytes(16);
    const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
    const enc = Buffer.concat([cipher.update("legacy-secret", "utf8"), cipher.final()]);
    const tag = cipher.getAuthTag();
    const legacy = Buffer.concat([salt, iv, tag, enc]).toString("base64");

    assert.equal(decrypt(legacy), "legacy-secret");
  });

  it("throws when AUTH_SECRET is missing", () => {
    delete process.env.AUTH_SECRET;
    assert.throws(() => encrypt("secret"), /AUTH_SECRET/);
  });

  it("hashes and verifies passwords with timing-safe comparison", () => {
    const hash = hashPassword("s3cr3t!");
    assert.equal(verifyPassword("s3cr3t!", hash), true);
    assert.equal(verifyPassword("wrong", hash), false);
    assert.equal(verifyPassword("s3cr3t!", "invalid-format"), false);
  });

  it("round-trips encrypted session data and returns null on tampering", () => {
    const token = encryptSessionData({ id: "r1", host: "10.0.0.1" });
    assert.deepEqual(decryptSessionData(token), { id: "r1", host: "10.0.0.1" });
    assert.equal(decryptSessionData(token + "tamper"), null);
  });
});

describe("rate limiter", () => {
  it("blocks requests after exceeding maxRequests in window", () => {
    const key = `test:${Date.now()}:${Math.random()}`;
    const cfg = { windowMs: 10000, maxRequests: 2 };

    const r1 = checkRateLimit(key, cfg);
    const r2 = checkRateLimit(key, cfg);
    const r3 = checkRateLimit(key, cfg);

    assert.equal(r1.allowed, true);
    assert.equal(r1.remaining, 1);
    assert.equal(r2.allowed, true);
    assert.equal(r2.remaining, 0);
    assert.equal(r3.allowed, false);
    assert.ok((r3.retryAfter ?? 0) >= 1);
    assert.equal(RATE_LIMIT_CONFIGS.api.maxRequests, 60);
  });
});

describe("validations", () => {
  it("validates routerSchema and allows partial routerUpdateSchema without password", () => {
    const valid = validateInput(routerSchema, {
      name: "Main",
      host: "192.168.88.1",
      username: "admin",
      password: "pw",
    });
    assert.equal(valid.success, true);

    const partial = validateInput(routerUpdateSchema, {
      name: "Main Updated",
      currency: "USD",
    });
    assert.equal(partial.success, true);
  });

  it("rejects invalid hotspotUserSchema payloads", () => {
    const bad = validateInput(hotspotUserSchema, { name: "", profile: "" });
    assert.equal(bad.success, false);
  });

  it("requires validity when expmode is enabled on hotspotProfileSchema", () => {
    const missing = validateInput(hotspotProfileSchema, {
      name: "1Jam",
      expmode: "rem",
    });
    assert.equal(missing.success, false);

    const ok = validateInput(hotspotProfileSchema, {
      name: "1Jam",
      expmode: "remc",
      validity: "1h",
      price: "5000",
    });
    assert.equal(ok.success, true);
  });
});

describe("mikhmon profile scripts", () => {
  it("builds remove+record on-login and scheduler scripts and parses metadata back", () => {
    const built = buildProfileScripts({
      name: "Paket-1Jam",
      expMode: "remc",
      validity: "1h",
      price: "5000",
      sellingPrice: "6000",
      lockUser: "Enable",
    });

    assert.ok(built.onLogin.includes(':put (",remc,5000,1h,6000,,Enable,")'));
    assert.ok(built.onLogin.includes('comment="mikhmon"'));
    assert.ok(built.onLogin.includes("mac-address=$mac"));
    assert.ok(built.schedulerEvent?.includes('/ip hotspot user remove $i'));
    assert.ok(built.schedulerEvent?.includes('profile="Paket-1Jam"'));

    const parsed = parseProfileOnLogin(built.onLogin);
    assert.deepEqual(parsed, {
      expMode: "remc",
      price: "5000",
      validity: "1h",
      sellingPrice: "6000",
      lockUser: "Enable",
    });
  });

  it("returns null schedulerEvent when expMode is 0", () => {
    const built = buildProfileScripts({ name: "NoExp", expMode: "0" });
    assert.equal(built.schedulerEvent, null);
    assert.equal(built.onLogin, "");
  });

  it("computes today and monthly income from Mikhmon sales scripts", () => {
    const summary = computeIncomeSummary(
      [
        { name: "nov/27/2026-|-10:00:00-|-u1-|-5000-|-ip-|-mac-|-1h-|-p1-|-" },
        { name: "nov/27/2026-|-11:00:00-|-u2-|-3000-|-ip-|-mac-|-1h-|-p1-|-" },
        { name: "nov/26/2026-|-09:00:00-|-u3-|-10000-|-ip-|-mac-|-1d-|-p2-|-" },
      ],
      "nov/27/2026",
    );
    assert.deepEqual(summary, {
      today: 8000,
      todayCount: 2,
      month: 18000,
      monthCount: 3,
    });
  });

  it("detects expired Mikhmon user comments accurately (v6 and v7)", () => {
    assert.equal(
      isMikhmonCommentExpired(
        "nov/27/2026 09:00:00",
        "nov/27/2026",
        "10:00:00",
      ),
      true,
    );
    assert.equal(
      isMikhmonCommentExpired(
        "2026-11-27 09:00:00",
        "2026-11-27",
        "10:00:00",
      ),
      true,
    );
    assert.equal(
      isMikhmonCommentExpired(
        "nov/27/2026 12:00:00",
        "nov/27/2026",
        "10:00:00",
      ),
      false,
    );
    assert.equal(
      isMikhmonCommentExpired("vc-123-11.27.26", "nov/27/2026", "10:00:00"),
      false,
    );
  });

  it("formats users as RouterOS script and RFC-4180 CSV and escapes HTML", () => {
    const script = formatUsersAsScript([
      { name: "u1", password: "p1", profile: "1h", comment: "batch1" },
    ]);
    assert.ok(script.startsWith("/ip hotspot user\nadd "));
    assert.ok(script.includes('name="u1"'));

    const csv = formatUsersAsCsv([
      { name: "u1", password: "p1", profile: "1h", comment: 'a,"b"' },
    ]);
    assert.ok(csv.includes('"a,""b"""'));

    assert.equal(
      escapeHtml('<script>"test"</script>'),
      "&lt;script&gt;&quot;test&quot;&lt;/script&gt;",
    );
  });
});
