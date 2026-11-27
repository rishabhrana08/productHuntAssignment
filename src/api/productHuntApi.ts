import type { GraphQLClient } from "./graphqlClient";
import { POST_BY_SLUG_QUERY, POSTS_QUERY } from "./queries";
import type { PostBySlugData, PostsData, PostsVariables } from "./schemas";

/** Thin typed wrapper so tests read as intent rather than raw GraphQL strings. */
export function productHuntApi(client: GraphQLClient) {
  return {
    posts: (variables: PostsVariables) => client.query<PostsData, PostsVariables>(POSTS_QUERY, variables),
    postBySlug: (slug: string) => client.query<PostBySlugData>(POST_BY_SLUG_QUERY, { slug }),
  };
}
