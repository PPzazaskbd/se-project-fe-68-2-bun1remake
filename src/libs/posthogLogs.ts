import { after } from "next/server";
import { SeverityNumber, type Logger } from "@opentelemetry/api-logs";
import { BatchLogRecordProcessor, LoggerProvider } from "@opentelemetry/sdk-logs";
import { OTLPLogExporter } from "@opentelemetry/exporter-logs-otlp-http";
import { resourceFromAttributes } from "@opentelemetry/resources";

// Server-only. A dedicated logger for PostHog Logs: only lines emitted through
// `logToPosthog` are exported. The app's existing console output is untouched.

type LogLevel = "info" | "warn" | "error";
type LogAttributes = Record<string, string | number | boolean>;

const SEVERITY: Record<LogLevel, SeverityNumber> = {
  info: SeverityNumber.INFO,
  warn: SeverityNumber.WARN,
  error: SeverityNumber.ERROR,
};

let loggerProvider: LoggerProvider | null = null;
let logger: Logger | null = null;
let initialised = false;

function getLogger(): Logger | null {
  if (initialised) return logger;
  initialised = true;

  const token = process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN?.trim();
  const host = process.env.NEXT_PUBLIC_POSTHOG_HOST?.trim();

  const missing = !token
    ? "NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN"
    : !host
      ? "NEXT_PUBLIC_POSTHOG_HOST"
      : null;

  if (missing || !token || !host) {
    if (process.env.NODE_ENV !== "production") {
      console.warn(
        `${missing} variable required by PostHog is missing or un-configured, this causes events to be silently missed. This error stops appearing once ${missing} is configured`,
      );
    }
    return null;
  }

  // Construct the provider directly and take the logger from it, rather than
  // from the global `logs` API, which can stay a no-op on version mismatches.
  loggerProvider = new LoggerProvider({
    resource: resourceFromAttributes({ "service.name": "hotel-booking-frontend" }),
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
  });
  logger = loggerProvider.getLogger("posthog-logs");
  return logger;
}

/**
 * Emit one structured log line to PostHog Logs and schedule a flush after the
 * response is sent. Never throws and never delays the response.
 * Do not pass secrets, request bodies or user data in `attributes`.
 */
export function logToPosthog(level: LogLevel, body: string, attributes: LogAttributes = {}) {
  try {
    const target = getLogger();
    if (!target) return;

    target.emit({
      body,
      severityNumber: SEVERITY[level],
      severityText: level.toUpperCase(),
      attributes,
    });

    after(async () => {
      await loggerProvider?.forceFlush().catch(() => {});
    });
  } catch {
    // Log export must never break the request.
  }
}
