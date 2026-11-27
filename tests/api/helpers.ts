import { expect } from "bun:test";
import type { GraphQLResponse } from "../../src/api/graphqlClient";

/** Patterns that suggest internals are leaking into an error response. */
export const LEAK_PATTERN = /(\.rb:\d+|traceback|backtrace|activerecord|PG::|sql syntax|stack trace)/i;

/** Fails with the actual GraphQL errors in the message, which beats "expected undefined to be defined". */
export function expectOk<T>(res: GraphQLResponse<T>): T {
  if (res.errors?.length) {
    throw new Error(`Unexpected GraphQL errors (HTTP ${res.status}): ${JSON.stringify(res.errors)}`);
  }
  expect(res.status).toBe(200);
  expect(res.data).toBeDefined();
  return res.data as T;
}

export const daysAgoIso = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString();
