import crypto from "crypto";
import { NextRequest } from "next/server";

export const ADMIN_COOKIE_NAME = "joynbloom_admin_session";
const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24; // 24 hours

function sha256(value: string): Buffer {
  return crypto.createHash("sha256").update(value).digest();
}

export function getAdminEnvConfig() {
  const email = (process.env.ADMIN_EMAIL || "").trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD || "";
  const secret =
    process.env.ADMIN_SESSION_SECRET ||
    (password ? crypto.createHash("sha256").update(`joynbloom-session:${password}`).digest("hex") : "");

  return {
    configured: Boolean(password),
    email,
    password,
    secret,
  };
}

export function verifyAdminCredentials(inputEmail: string, inputPassword: string): boolean {
  const { configured, email, password } = getAdminEnvConfig();
  if (!configured) return false;

  const passwordMatch = crypto.timingSafeEqual(sha256(inputPassword), sha256(password));
  if (!email) {
    return passwordMatch;
  }

  const normalizedInputEmail = (inputEmail || "").trim().toLowerCase();
  const emailMatch = crypto.timingSafeEqual(sha256(normalizedInputEmail), sha256(email));
  return emailMatch && passwordMatch;
}

export function createAdminSessionToken(email: string): { token: string; maxAge: number } {
  const { secret } = getAdminEnvConfig();
  const exp = Math.floor(Date.now() / 1000) + SESSION_MAX_AGE_SECONDS;
  const payload = Buffer.from(JSON.stringify({ email, exp }), "utf8").toString("base64url");
  const sig = crypto.createHmac("sha256", secret).update(payload).digest("base64url");
  return {
    token: `${payload}.${sig}`,
    maxAge: SESSION_MAX_AGE_SECONDS,
  };
}

export function verifyAdminSessionToken(token?: string): { valid: boolean; email?: string } {
  if (!token) return { valid: false };
  const { configured, secret } = getAdminEnvConfig();
  if (!configured || !secret) return { valid: false };

  const parts = token.split(".");
  if (parts.length !== 2) return { valid: false };

  const [payload, sig] = parts;
  const expectedSig = crypto.createHmac("sha256", secret).update(payload).digest("base64url");
  const sigValid = crypto.timingSafeEqual(sha256(sig), sha256(expectedSig));
  if (!sigValid) return { valid: false };

  try {
    const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as {
      email?: string;
      exp?: number;
    };
    if (!parsed.exp || parsed.exp < Math.floor(Date.now() / 1000)) {
      return { valid: false };
    }
    return { valid: true, email: parsed.email };
  } catch {
    return { valid: false };
  }
}

export function isAdminAuthenticated(req: NextRequest): { authenticated: boolean; email?: string } {
  const token = req.cookies.get(ADMIN_COOKIE_NAME)?.value;
  const result = verifyAdminSessionToken(token);
  return { authenticated: result.valid, email: result.email };
}

