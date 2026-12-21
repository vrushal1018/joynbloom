import { NextRequest, NextResponse } from "next/server";
import { getAdminEnvConfig, isAdminAuthenticated } from "@/lib/adminAuth";

export async function GET(req: NextRequest) {
  const { configured } = getAdminEnvConfig();
  const { authenticated, email } = isAdminAuthenticated(req);

  return NextResponse.json({
    configured,
    authenticated,
    email: authenticated ? email : undefined,
  });
}

