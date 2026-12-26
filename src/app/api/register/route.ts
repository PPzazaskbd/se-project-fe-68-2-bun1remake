import { after, NextRequest, NextResponse } from "next/server";
import { buildBackendUrl } from "@/libs/backendApiBase";
import { flushPosthogLogs, logError, logInfo } from "@/libs/posthogLogs";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();

    const res = await fetch(buildBackendUrl("/auth/register/initiate"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });

    const payload = await res.json().catch(() => null);

    if (res.ok) {
      logInfo("Registration initiated via backend", { status: res.status });
    } else {
      logError("Backend rejected registration", { status: res.status });
    }
    after(flushPosthogLogs);

    return NextResponse.json(
      payload ?? { message: "Registration failed." },
      { status: res.status },
    );
  } catch {
    logError("Registration service unavailable", { route: "/api/register" });
    after(flushPosthogLogs);
    return NextResponse.json({ message: "Registration service unavailable." }, { status: 502 });
  }
}
