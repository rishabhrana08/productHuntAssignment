import { describe, expect, test } from "bun:test";
import { GraphQLClient } from "../../src/api/graphqlClient";
import { productHuntApi } from "../../src/api/productHuntApi";
import { LEAK_PATTERN } from "./helpers";

// These two don't need a token, so they always run (including on forks without secrets).
describe("Authentication", () => {
  test("rejects requests without a token", async () => {
    const api = productHuntApi(new GraphQLClient({ token: null, maxRetries: 0 }));

    const res = await api.posts({ first: 1 });

    expect(res.status).toBe(401);
    expect(res.data?.posts).toBeUndefined();
  });

  test("rejects an invalid token without leaking internals", async () => {
    const api = productHuntApi(new GraphQLClient({ token: "not-a-real-token-123", maxRetries: 0 }));

    const res = await api.posts({ first: 1 });

    expect(res.status).toBe(401);
    expect(res.data?.posts).toBeUndefined();
    expect(JSON.stringify(res.raw)).not.toMatch(LEAK_PATTERN);
  });
});
