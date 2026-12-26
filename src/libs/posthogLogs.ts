import { SeverityNumber } from "@opentelemetry/api-logs";
import { OTLPLogExporter } from "@opentelemetry/exporter-logs-otlp-http";
import { resourceFromAttributes } from "@opentelemetry/resources";
import {
  BatchLogRecordProcessor,
  LoggerProvider,
} from "@opentelemetry/sdk-logs";

type LogAttributes = Record<string, string | number | boolean>;

const token = process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN?.trim();
const host = process.env.NEXT_PUBLIC_POSTHOG_HOST?.trim();

if ((!token || !host) && process.env.NODE_ENV !== "production") {
  const missing = !token
    ? "NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN"
    : "NEXT_PUBLIC_POSTHOG_HOST";
  console.warn(
    `${missing} variable required by PostHog is missing or un-configured, this causes events to be silently missed. This error stops appearing once ${missing} is configured`,
  );
}

// Dedicated provider: only lines emitted through `posthogLogger` are exported.
// The app's existing console/logging output is untouched.
const loggerProvider =
  token && host
    ? new LoggerProvider({
        resource: resourceFromAttributes({ "service.name": "hotel-booking-web" }),
        processors: [
          new BatchLogRecordProcessor({
            exporter: new OTLPLogExporter({
              url: `${host.replace(/\/+$/, "")}/i/v1/logs`,
              headers: {
                Authorization: `Bearer ${token}`,
                "Content-Type": "application/json",
              },
            }),
          }),
        ],
      })
    : null;

const logger = loggerProvider?.getLogger("hotel-booking-web");

export function logInfo(body: string, attributes: LogAttributes = {}) {
  logger?.emit({
    body,
    severityNumber: SeverityNumber.INFO,
    severityText: "INFO",
    attributes,
  });
}

export function logError(body: string, attributes: LogAttributes = {}) {
  logger?.emit({
    body,
    severityNumber: SeverityNumber.ERROR,
    severityText: "ERROR",
    attributes,
  });
}

// Route handlers finish before the batch processor sends, so flush after the
// response. Never throws and never delays the response.
export async function flushPosthogLogs() {
  try {
    await loggerProvider?.forceFlush();
  } catch {
    // Log delivery must never affect the app.
  }
}
