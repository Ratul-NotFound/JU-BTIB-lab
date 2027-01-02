"use server";

import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth-guard";
import { blogPostSchema, type BlogPostInput } from "@/server/validators/schemas";
import { invalidateCache, CACHE_TAGS } from "@/server/cache";
import { formatActionError } from "@/lib/action-error";
import { logAuditAsync } from "@/lib/audit";
import { Role, PostStatus } from "@prisma/client";
import { sanitizeRichHtml } from "@/lib/sanitize";

export async function createBlogPost(input: BlogPostInput) {
  try {
    const user = await requireRole([Role.SUPER_ADMIN, Role.EDITOR]);
    const validated = blogPostSchema.parse(input);

    if (validated.status === PostStatus.SCHEDULED && !validated.publishedAt) {
      throw new Error("Scheduled articles require a publication date and time.");
    }

    const cleanBody = sanitizeRichHtml(validated.bodyHtml);
    const { tagIds = [], ...data } = validated;

    const post = await db.blogPost.create({
      data: {
        ...data,
        bodyHtml: cleanBody,
        publishedAt:
          validated.status === PostStatus.PUBLISHED && !validated.publishedAt
            ? new Date()
            : validated.publishedAt,
        tags: {
          create: tagIds.map((tagId) => ({
            tagId,
          })),
        },
      },
    });

    logAuditAsync({
      userId: user.id,
      userName: user.name,
      userEmail: user.email,
      action: "CREATE",
      entity: "BlogPost",
      entityId: post.id,
      details: { title: post.title, slug: post.slug },
    });

    invalidateCache(CACHE_TAGS.BLOG);
    return { success: true, data: post };
  } catch (error) {
    throw new Error(formatActionError(error, "Failed to create blog post"));
  }
}

export async function updateBlogPost(id: string, input: Partial<BlogPostInput>) {
  try {
    const user = await requireRole([Role.SUPER_ADMIN, Role.EDITOR]);
    const validated = blogPostSchema.partial().parse(input);

    const existing = await db.blogPost.findUnique({
      where: { id },
      select: { publishedAt: true, status: true },
    });
    if (!existing) {
      throw new Error("Article not found.");
    }

    const nextStatus = validated.status ?? existing.status;
    let nextPublishedAt: Date | null | undefined;
    if (input.publishedAt !== undefined) {
      nextPublishedAt = validated.publishedAt ?? null;
    } else if (nextStatus === PostStatus.PUBLISHED && !existing.publishedAt) {
      nextPublishedAt = new Date();
    }

    if (
      nextStatus === PostStatus.SCHEDULED &&
      (nextPublishedAt === undefined ? !existing.publishedAt : !nextPublishedAt)
    ) {
      throw new Error("Scheduled articles require a publication date and time.");
    }

    const cleanBody =
      input.bodyHtml !== undefined && validated.bodyHtml !== undefined
        ? sanitizeRichHtml(validated.bodyHtml)
        : undefined;

    // Only touch tag relations when caller explicitly supplied tagIds
    const hasTagIds = input.tagIds !== undefined;

    const updated = await db.blogPost.update({
      where: { id },
      data: {
        ...(input.title !== undefined && { title: validated.title }),
        ...(input.slug !== undefined && { slug: validated.slug }),
        ...(input.excerpt !== undefined && { excerpt: validated.excerpt }),
        ...(cleanBody !== undefined && { bodyHtml: cleanBody }),
        ...(input.coverImage !== undefined && { coverImage: validated.coverImage }),
        ...(input.authorName !== undefined && { authorName: validated.authorName }),
        ...(input.categoryId !== undefined && { categoryId: validated.categoryId }),
        ...(input.status !== undefined && { status: validated.status }),
        ...(nextPublishedAt !== undefined && { publishedAt: nextPublishedAt }),
        ...(input.readingTime !== undefined && { readingTime: validated.readingTime }),
        ...(input.metaTitle !== undefined && { metaTitle: validated.metaTitle }),
        ...(input.metaDescription !== undefined && { metaDescription: validated.metaDescription }),
        ...(hasTagIds && {
          tags: {
            deleteMany: {},
            create: (validated.tagIds || []).map((tagId) => ({
              tagId,
            })),
          },
        }),
      },
    });

    logAuditAsync({
      userId: user.id,
      userName: user.name,
      userEmail: user.email,
      action: "UPDATE",
      entity: "BlogPost",
      entityId: id,
      details: { title: updated.title },
    });

    invalidateCache(CACHE_TAGS.BLOG);
    return { success: true, data: updated };
  } catch (error) {
    throw new Error(formatActionError(error, "Failed to update blog post"));
  }
}

export async function deleteBlogPost(id: string) {
  try {
    const user = await requireRole([Role.SUPER_ADMIN, Role.EDITOR]);

    const deleted = await db.blogPost.delete({
      where: { id },
    });

    logAuditAsync({
      userId: user.id,
      userName: user.name,
      userEmail: user.email,
      action: "DELETE",
      entity: "BlogPost",
      entityId: id,
      details: { title: deleted.title },
    });

    invalidateCache(CACHE_TAGS.BLOG);
    return { success: true };
  } catch (error) {
    throw new Error(formatActionError(error, "Failed to delete blog post"));
  }
}
