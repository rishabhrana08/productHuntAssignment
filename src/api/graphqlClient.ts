import { env } from "../config/env";
import { createLogger } from "../utils/logger";

const log = createLogger("graphql");

export interface GraphQLError {
  message?: string;
  path?: (string | number)[];
  extensions?: Record<string, unknown>;
  // Product Hunt returns OAuth errors in a different shape ({ error, error_description })
  error?: string;
  error_description?: string;
}

export interface GraphQLResponse<T> {
  status: number;
  headers: Headers;
  data?: T;
  errors?: GraphQLError[];
  durationMs: number;
  raw: unknown;
}

export interface ClientOptions {
  /** undefined = use PH_API_TOKEN, null = send no Authorization header */
  token?: string | null;
  url?: string;
  /** Retries for network errors, 429 and 5xx only. Assertion failures are never retried here. */
  maxRetries?: number;
  timeoutMs?: number;
}

const MAX_RETRY_WAIT_MS = 10_000;

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const backoffMs = (attempt: number) => 500 * 2 ** attempt + Math.floor(Math.random() * 200);
const isRetryable = (status: number) => status === 429 || status >= 500;

function waitFromHeaders(headers: Headers): number | undefined {
  const value = headers.get("retry-after") ?? headers.get("x-rate-limit-reset");
  const seconds = value ? Number(value) : NaN;
  return Number.isFinite(seconds) ? seconds * 1000 : undefined;
}

export class GraphQLClient {
  constructor(private readonly options: ClientOptions = {}) {}

  async query<T, V extends object = Record<string, unknown>>(query: string, variables?: V): Promise<GraphQLResponse<T>> {
    const url = this.options.url ?? env.apiUrl;
    const maxRetries = this.options.maxRetries ?? 2;
    const token = this.options.token === undefined ? env.apiToken : this.options.token;
    const operation = query.match(/(?:query|mutation)\s+(\w+)/)?.[1] ?? "anonymous";

    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      Accept: "application/json",
    };
    if (token) headers.Authorization = `Bearer ${token}`;

    for (let attempt = 0; ; attempt++) {
      const started = performance.now();
      let response: Response;

      try {
        response = await fetch(url, {
          method: "POST",
          headers,
          body: JSON.stringify({ query, variables }),
          signal: AbortSignal.timeout(this.options.timeoutMs ?? 15_000),
        });
      } catch (err) {
        if (attempt < maxRetries) {
          log.warn(`${operation}: network error, retrying (${attempt + 1}/${maxRetries})`, { error: String(err) });
          await sleep(backoffMs(attempt));
          continue;
        }
        log.error(`${operation}: network error, giving up`, { error: String(err) });
        throw err;
      }

      const durationMs = Math.round(performance.now() - started);

      if (isRetryable(response.status) && attempt < maxRetries) {
        const wait = waitFromHeaders(response.headers) ?? backoffMs(attempt);
        if (wait <= MAX_RETRY_WAIT_MS) {
          log.warn(`${operation}: got ${response.status}, retrying in ${wait}ms (${attempt + 1}/${maxRetries})`);
          await sleep(wait);
          continue;
        }
      }

      const text = await response.text();
      let raw: unknown;
      try {
        raw = JSON.parse(text);
      } catch {
        raw = text;
      }

      const body = (typeof raw === "object" && raw !== null ? raw : {}) as { data?: T | null; errors?: GraphQLError[] };

      log.info(`${operation} -> ${response.status} in ${durationMs}ms`, {
        errors: body.errors?.length ?? 0,
        rateLimitRemaining: response.headers.get("x-rate-limit-remaining"),
      });
      log.debug(`${operation} variables`, variables);
      if (body.errors?.length) log.debug(`${operation} errors`, body.errors);

      return {
        status: response.status,
        headers: response.headers,
        data: body.data ?? undefined,
        errors: body.errors,
        durationMs,
        raw,
      };
    }
  }
}
