import { NextRequest, NextResponse } from "next/server";
import {
  ADMIN_COOKIE_NAME,
  createAdminSessionToken,
  getAdminEnvConfig,
  verifyAdminCredentials,
} from "@/lib/adminAuth";

export async function POST(req: NextRequest) {
  const { configured } = getAdminEnvConfig();
  if (!configured) {
    return NextResponse.json(
      {
        success: false,
        message: "Admin login is not configured. Set ADMIN_EMAIL and ADMIN_PASSWORD in your environment variables.",
      },
      { status: 503 }
    );
  }

  try {
    const body = (await req.json()) as { email?: string; password?: string };
    const email = (body.email || "").trim();
    const password = body.password || "";

    if (!password) {
      return NextResponse.json(
        { success: false, message: "Password is required." },
        { status: 400 }
      );
    }

    if (!verifyAdminCredentials(email, password)) {
      return NextResponse.json(
        { success: false, message: "Invalid admin email or password." },
        { status: 401 }
      );
    }

    const { token, maxAge } = createAdminSessionToken(email || "admin");
    const response = NextResponse.json({
      success: true,
      email: email || "admin",
    });

    response.cookies.set(ADMIN_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge,
    });

    return response;
  } catch {
    return NextResponse.json(
      { success: false, message: "Invalid request payload." },
      { status: 400 }
    );
  }
}

