import { describe, expect, test } from "bun:test";
import { GraphQLClient } from "../../src/api/graphqlClient";
import { POSTS_QUERY } from "../../src/api/queries";
import { hasApiToken } from "../../src/config/env";

const RATE_HEADERS = ["x-rate-limit-limit", "x-rate-limit-remaining", "x-rate-limit-reset"] as const;

const readRateLimit = (headers: Headers) => ({
  limit: Number(headers.get("x-rate-limit-limit")),
  remaining: Number(headers.get("x-rate-limit-remaining")),
  reset: Number(headers.get("x-rate-limit-reset")),
});

describe.skipIf(!hasApiToken)("Rate limiting", () => {
  test("responses expose rate-limit headers and the remaining budget goes down", async () => {
    const client = new GraphQLClient();

    const first = await client.query(POSTS_QUERY, { first: 1 });
    const second = await client.query(POSTS_QUERY, { first: 1 });

    const missing = RATE_HEADERS.filter((name) => first.headers.get(name) === null);
    expect(missing).toEqual([]);

    const a = readRateLimit(first.headers);
    const b = readRateLimit(second.headers);

    expect(a.remaining).toBeLessThanOrEqual(a.limit);
    // Either budget was spent, or the window rolled over between the two calls.
    const windowReset = b.remaining >= a.remaining && b.reset > a.reset;
    expect(b.remaining < a.remaining || windowReset).toBe(true);
  });
});
