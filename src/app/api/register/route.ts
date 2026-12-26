import { NextRequest, NextResponse } from "next/server";
import { buildBackendUrl } from "@/libs/backendApiBase";
import { logToPosthog } from "@/libs/posthogLogs";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();

    const res = await fetch(buildBackendUrl("/auth/register/initiate"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });

    const payload = await res.json().catch(() => null);

    logToPosthog(res.ok ? "info" : "warn", "Registration initiate request completed", {
      route: "/api/register",
      backend_status: res.status,
    });

    return NextResponse.json(
      payload ?? { message: "Registration failed." },
      { status: res.status },
    );
  } catch {
    logToPosthog("error", "Registration backend unavailable", { route: "/api/register" });
    return NextResponse.json({ message: "Registration service unavailable." }, { status: 502 });
  }
}
