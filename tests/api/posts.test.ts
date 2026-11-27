import { describe, expect, test } from "bun:test";
import { GraphQLClient } from "../../src/api/graphqlClient";
import { productHuntApi } from "../../src/api/productHuntApi";
import { PostSchema } from "../../src/api/schemas";
import { hasApiToken } from "../../src/config/env";
import { daysAgoIso, expectOk } from "./helpers";

describe.skipIf(!hasApiToken)("Posts", () => {
  // The client is stateless, so sharing it doesn't couple tests together.
  const api = productHuntApi(new GraphQLClient());

  test("posts list matches the published contract", async () => {
    const data = expectOk(await api.posts({ first: 10, postedAfter: daysAgoIso(7) }));
    const nodes = data.posts.edges.map((edge) => edge.node);

    expect(nodes.length).toBeGreaterThan(0);
    expect(nodes.length).toBeLessThanOrEqual(10);

    for (const node of nodes) {
      const result = PostSchema.safeParse(node);
      if (!result.success) {
        throw new Error(`Post "${node.slug}" does not match schema: ${result.error.message}`);
      }
    }
  });

  test("order: VOTES returns posts with the highest votes first", async () => {
    const data = expectOk(await api.posts({ first: 20, order: "VOTES", postedAfter: daysAgoIso(7) }));
    const votes = data.posts.edges.map((edge) => edge.node.votesCount);

    expect(votes.length).toBeGreaterThan(1);
    expect(votes).toEqual([...votes].sort((a, b) => b - a));
  });

  test("a post fetched by slug matches the one returned in the list", async () => {
    const list = expectOk(await api.posts({ first: 1, order: "RANKING" }));
    const fromList = list.posts.edges[0]?.node;
    expect(fromList).toBeDefined();

    const single = expectOk(await api.postBySlug(fromList!.slug));

    expect(single.post).not.toBeNull();
    // votesCount is left out on purpose: it can legitimately change between the two calls.
    expect(single.post).toMatchObject({
      id: fromList!.id,
      name: fromList!.name,
      slug: fromList!.slug,
      url: fromList!.url,
    });
  });

  test("cursor pagination returns the next page with no overlap", async () => {
    const page1 = expectOk(await api.posts({ first: 5, order: "NEWEST" }));
    const { hasNextPage, endCursor } = page1.posts.pageInfo;
    expect(hasNextPage).toBe(true);
    expect(endCursor).toBeTruthy();

    const page2 = expectOk(await api.posts({ first: 5, order: "NEWEST", after: endCursor! }));

    const page1Ids = new Set(page1.posts.edges.map((edge) => edge.node.id));
    const repeated = page2.posts.edges.filter((edge) => page1Ids.has(edge.node.id)).map((edge) => edge.node.slug);

    expect(page2.posts.edges.length).toBeGreaterThan(0);
    expect(repeated).toEqual([]);
  });
});
