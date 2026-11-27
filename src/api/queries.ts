export const POST_FIELDS = /* GraphQL */ `
  fragment PostFields on Post {
    id
    name
    tagline
    slug
    url
    votesCount
    commentsCount
    createdAt
    featuredAt
    website
  }
`;

export const POSTS_QUERY = /* GraphQL */ `
  query Posts($first: Int!, $after: String, $order: PostsOrder, $postedAfter: DateTime) {
    posts(first: $first, after: $after, order: $order, postedAfter: $postedAfter) {
      pageInfo {
        hasNextPage
        endCursor
      }
      edges {
        cursor
        node {
          ...PostFields
        }
      }
    }
  }
  ${POST_FIELDS}
`;

export const POST_BY_SLUG_QUERY = /* GraphQL */ `
  query PostBySlug($slug: String!) {
    post(slug: $slug) {
      ...PostFields
    }
  }
  ${POST_FIELDS}
`;

export const INVALID_FIELD_QUERY = /* GraphQL */ `
  query InvalidField {
    posts(first: 1) {
      edges {
        node {
          id
          notARealField
        }
      }
    }
  }
`;
