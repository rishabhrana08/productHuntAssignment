import { z } from "zod";

const isoDate = z.string().datetime({ offset: true });

export const PostSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  tagline: z.string(),
  slug: z.string().min(1),
  url: z.string().url(),
  votesCount: z.number().int().nonnegative(),
  commentsCount: z.number().int().nonnegative(),
  createdAt: isoDate,
  featuredAt: isoDate.nullable(),
  website: z.string().url(),
});

export type Post = z.infer<typeof PostSchema>;

export type PostsOrder = "RANKING" | "NEWEST" | "VOTES" | "FEATURED_AT";

export interface PageInfo {
  hasNextPage: boolean;
  endCursor: string | null;
}

export interface Connection<T> {
  pageInfo: PageInfo;
  edges: { cursor: string; node: T }[];
}

export interface PostsData {
  posts: Connection<Post>;
}

export interface PostBySlugData {
  post: Post | null;
}

export interface PostsVariables {
  first: number;
  after?: string;
  order?: PostsOrder;
  postedAfter?: string;
}
