import { describe, expect, test } from "bun:test";
import { GraphQLClient } from "../../src/api/graphqlClient";
import { INVALID_FIELD_QUERY } from "../../src/api/queries";
import { hasApiToken } from "../../src/config/env";
import { LEAK_PATTERN } from "./helpers";

describe.skipIf(!hasApiToken)("Error handling", () => {
  test("an unknown field returns a clear GraphQL error, no data and no stack trace", async () => {
    const res = await new GraphQLClient().query(INVALID_FIELD_QUERY);

    expect(res.data).toBeUndefined();
    expect(res.errors?.length).toBeGreaterThan(0);
    expect(res.errors![0]!.message).toContain("notARealField");
    expect(JSON.stringify(res.raw)).not.toMatch(LEAK_PATTERN);
  });
});
