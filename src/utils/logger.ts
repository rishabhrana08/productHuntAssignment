import { appendFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { env } from "../config/env";

export type LogLevel = "debug" | "info" | "warn" | "error";

const PRIORITY: Record<LogLevel, number> = { debug: 10, info: 20, warn: 30, error: 40 };
const LOG_DIR = "logs";
const LOG_FILE = join(LOG_DIR, `run-${new Date().toISOString().slice(0, 10)}.log`);

mkdirSync(LOG_DIR, { recursive: true });

// Never let a token end up in a log file or CI output.
const mask = (text: string) => text.replace(/Bearer\s+[\w.-]+/gi, "Bearer ***");

export interface Logger {
  debug(msg: string, meta?: unknown): void;
  info(msg: string, meta?: unknown): void;
  warn(msg: string, meta?: unknown): void;
  error(msg: string, meta?: unknown): void;
}

export function createLogger(scope: string): Logger {
  const write = (level: LogLevel, msg: string, meta?: unknown) => {
    if (PRIORITY[level] < PRIORITY[env.logLevel]) return;

    const suffix = meta === undefined ? "" : ` ${JSON.stringify(meta)}`;
    const line = mask(`${new Date().toISOString()} ${level.toUpperCase().padEnd(5)} [${scope}] ${msg}${suffix}`);

    appendFileSync(LOG_FILE, line + "\n");
    // Keep test output readable: only warnings/errors go to the console by default.
    if (PRIORITY[level] >= PRIORITY.warn || process.env.LOG_TO_CONSOLE === "true") {
      console.log(line);
    }
  };

  return {
    debug: (m, meta) => write("debug", m, meta),
    info: (m, meta) => write("info", m, meta),
    warn: (m, meta) => write("warn", m, meta),
    error: (m, meta) => write("error", m, meta),
  };
}
