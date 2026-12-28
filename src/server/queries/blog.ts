import { db } from "@/lib/db";
import { PostStatus, Prisma } from "@prisma/client";
import { unstable_cache } from "next/cache";
import { cache } from "react";
import { CACHE_TAGS } from "@/lib/cache-tags";

function isPostPubliclyLive(post: { status: PostStatus; publishedAt: Date | string | null }): boolean {
  const now = Date.now();
  if (post.status === PostStatus.PUBLISHED) {
    return !post.publishedAt || new Date(post.publishedAt).getTime() <= now;
  }
  if (post.status === PostStatus.SCHEDULED) {
    return Boolean(post.publishedAt && new Date(post.publishedAt).getTime() <= now);
  }
  return false;
}

function getCachedPublicBlogCandidates(categorySlug?: string, tagSlug?: string) {
  const cacheKey = [
    "blog-posts-public-candidates",
    categorySlug ?? "any",
    tagSlug ?? "any",
  ];
  return unstable_cache(
    async () => {
      const where: Prisma.BlogPostWhereInput = {
        status: { in: [PostStatus.PUBLISHED, PostStatus.SCHEDULED] },
      };

      if (categorySlug) {
        where.category = { slug: categorySlug };
      }

      if (tagSlug) {
        where.tags = {
          some: {
            tag: { slug: tagSlug },
          },
        };
      }

      return await db.blogPost.findMany({
        where,
        orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
        take: 200,
        include: {
          category: true,
          tags: {
            include: { tag: true },
          },
        },
      });
    },
    cacheKey,
    {
      tags: [CACHE_TAGS.BLOG],
      revalidate: 3600,
    }
  )();
}

function getCachedAdminBlogPosts(status?: PostStatus, categorySlug?: string) {
  const cacheKey = ["admin-blog-posts-list", status ?? "all", categorySlug ?? "all"];
  return unstable_cache(
    async () => {
      const where: Prisma.BlogPostWhereInput = {};
      if (status) {
        where.status = status;
      }
      if (categorySlug) {
        where.category = { slug: categorySlug };
      }
      return await db.blogPost.findMany({
        where,
        orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
        take: 250,
        include: {
          category: true,
          tags: {
            include: { tag: true },
          },
        },
      });
    },
    cacheKey,
    {
      tags: [CACHE_TAGS.BLOG],
      revalidate: 3600,
    }
  )();
}

export const getBlogPosts = cache(async function getBlogPosts(options?: {
  status?: PostStatus;
  categorySlug?: string;
  tagSlug?: string;
  limit?: number;
  includeUnpublished?: boolean;
}) {
  try {
    if (options?.includeUnpublished && !options?.tagSlug && !options?.limit) {
      return await getCachedAdminBlogPosts(options?.status, options?.categorySlug);
    }

    if (
      options?.includeUnpublished ||
      (options?.status && options.status !== PostStatus.PUBLISHED)
    ) {
      const where: Prisma.BlogPostWhereInput = {};

      if (options?.status) {
        where.status = options.status;
      }

      if (options?.categorySlug) {
        where.category = { slug: options.categorySlug };
      }

      if (options?.tagSlug) {
        where.tags = {
          some: {
            tag: { slug: options.tagSlug },
          },
        };
      }

      return await db.blogPost.findMany({
        where,
        orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
        take: options?.limit ?? 200,
        include: {
          category: true,
          tags: {
            include: { tag: true },
          },
        },
      });
    }

    // Filter live published/scheduled posts dynamically after cache read so scheduled posts go live on time
    const candidates = await getCachedPublicBlogCandidates(
      options?.categorySlug,
      options?.tagSlug
    );
    const live = candidates.filter((p) => isPostPubliclyLive(p));
    return options?.limit ? live.slice(0, options.limit) : live;
  } catch (error) {
    console.error("Error fetching blog posts:", error);
    return [];
  }
});

function getCachedBlogPostBySlug(slug: string) {
  const cacheKey = ["blog-post-by-slug", slug];
  return unstable_cache(
    async () => {
      return await db.blogPost.findUnique({
        where: { slug },
        include: {
          category: true,
          tags: {
            include: { tag: true },
          },
        },
      });
    },
    cacheKey,
    {
      tags: [CACHE_TAGS.BLOG],
      revalidate: 3600,
    }
  )();
}

export const getBlogPostBySlug = cache(async function getBlogPostBySlug(slug: string) {
  try {
    const post = await getCachedBlogPostBySlug(slug);
    if (!post || !isPostPubliclyLive(post)) {
      return null;
    }
    return post;
  } catch (error) {
    console.error(`Error fetching blog post by slug ${slug}:`, error);
    return null;
  }
});
