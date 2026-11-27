import "dotenv/config";
import type { LogLevel } from "../utils/logger";

const LOG_LEVELS: LogLevel[] = ["debug", "info", "warn", "error"];

function logLevelFromEnv(): LogLevel {
  const value = (process.env.LOG_LEVEL ?? "info").toLowerCase();
  return (LOG_LEVELS as string[]).includes(value) ? (value as LogLevel) : "info";
}

export const env = {
  apiUrl: process.env.PH_API_URL ?? "https://api.producthunt.com/v2/api/graphql",
  apiToken: process.env.PH_API_TOKEN ?? "",
  webBaseUrl: process.env.PH_BASE_URL ?? "https://www.producthunt.com",
  logLevel: logLevelFromEnv(),
  isCI: Boolean(process.env.CI),
} as const;

export const hasApiToken = env.apiToken.length > 0;
