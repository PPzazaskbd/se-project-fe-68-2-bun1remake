import { after, NextRequest, NextResponse } from "next/server";
import { buildBackendUrl } from "@/libs/backendApiBase";
import { flushPosthogLogs, logError, logInfo } from "@/libs/posthogLogs";

function getAuthorizationHeader(request: NextRequest) {
  return request.headers.get("authorization");
}

function jsonResponse(payload: unknown, status: number, fallbackMessage: string) {
  if (payload === null || payload === undefined) {
    return NextResponse.json({ message: fallbackMessage }, { status });
  }

  return NextResponse.json(payload, { status });
}

export async function GET(request: NextRequest) {
  const authorization = getAuthorizationHeader(request);

  if (!authorization) {
    return NextResponse.json({ message: "Unauthorized." }, { status: 401 });
  }

  try {
    const response = await fetch(buildBackendUrl("/bookings"), {
      method: "GET",
      headers: {
        Authorization: authorization,
      },
      cache: "no-store",
    });
    const payload = await response.json().catch(() => null);

    return jsonResponse(payload, response.status, "Failed to load bookings.");
  } catch {
    return NextResponse.json(
      { message: "Booking service unavailable." },
      { status: 502 },
    );
  }
}

export async function POST(request: NextRequest) {
  const authorization = getAuthorizationHeader(request);

  if (!authorization) {
    return NextResponse.json({ message: "Unauthorized." }, { status: 401 });
  }

  try {
    const body = (await request.json()) as Record<string, unknown>;
    const { hotelId, ...bookingPayload } = body;

    if (typeof hotelId !== "string" || !hotelId.trim()) {
      return NextResponse.json(
        { message: "hotelId is required." },
        { status: 400 },
      );
    }

    const response = await fetch(buildBackendUrl(`/hotels/${encodeURIComponent(hotelId)}/bookings`), {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: authorization,
      },
      body: JSON.stringify(bookingPayload),
    });
    const payload = await response.json().catch(() => null);

    if (response.ok) {
      logInfo("Booking created via backend", { status: response.status });
    } else {
      logError("Backend rejected booking creation", { status: response.status });
    }
    after(flushPosthogLogs);

    return jsonResponse(payload, response.status, "Failed to create booking.");
  } catch {
    logError("Booking service unavailable on create", { route: "/api/bookings" });
    after(flushPosthogLogs);
    return NextResponse.json(
      { message: "Booking service unavailable." },
      { status: 502 },
    );
  }
}
