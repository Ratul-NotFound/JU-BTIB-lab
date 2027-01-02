"use server";

import { unstable_cache } from "next/cache";
import { db } from "@/lib/db";
import { requireAuth, requireRole } from "@/lib/auth-guard";
import { formatActionError } from "@/lib/action-error";
import { safeAssetUrlSchema } from "@/server/validators/schemas";
import { Role, NoticeCategory, NoticePriority, NoticeAudience } from "@prisma/client";
import { invalidateCache, CACHE_TAGS } from "@/server/cache";
import { z } from "zod";

const noticeSchema = z.object({
  title: z
    .string()
    .trim()
    .min(2, "Title must be at least 2 characters")
    .max(200, "Title cannot exceed 200 characters"),
  content: z
    .string()
    .trim()
    .min(5, "Notice content must be at least 5 characters")
    .max(15000, "Notice content is too long"),
  category: z.nativeEnum(NoticeCategory).default(NoticeCategory.GENERAL),
  priority: z.nativeEnum(NoticePriority).default(NoticePriority.NORMAL),
  targetAudience: z.nativeEnum(NoticeAudience).default(NoticeAudience.ALL),
  pinned: z.boolean().default(false),
  published: z.boolean().default(true),
  expiresAt: z
    .string()
    .optional()
    .nullable()
    .refine((v) => !v || !Number.isNaN(Date.parse(v)), "Invalid expiration date"),
  authorName: z.string().max(150).optional().nullable(),
  imageUrl: safeAssetUrlSchema,
  attachmentUrl: safeAssetUrlSchema,
  attachmentName: z.string().max(200).optional().nullable(),
});

export type NoticeInput = z.infer<typeof noticeSchema>;

function parseNoticeExpiry(raw?: string | null): Date | null {
  if (!raw || !raw.trim()) return null;
  const trimmed = raw.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return new Date(`${trimmed}T23:59:59+06:00`);
  }
  return new Date(trimmed);
}

/**
 * Super Admin / Editor: Create a new laboratory notice or announcement.
 */
export async function createNoticeAction(input: NoticeInput) {
  try {
    const adminUser = await requireRole([Role.SUPER_ADMIN, Role.EDITOR]);
    const validated = noticeSchema.parse(input);

    const author = validated.authorName?.trim() || adminUser.name || "Lab Administration";

    const notice = await db.labNotice.create({
      data: {
        title: validated.title,
        content: validated.content,
        category: validated.category,
        priority: validated.priority,
        targetAudience: validated.targetAudience,
        pinned: validated.pinned,
        published: validated.published,
        expiresAt: parseNoticeExpiry(validated.expiresAt),
        authorName: author,
        imageUrl: validated.imageUrl || null,
        attachmentUrl: validated.attachmentUrl || null,
        attachmentName: validated.attachmentName?.trim() || null,
        userId: adminUser.id,
      },
    });

    await db.auditLog.create({
      data: {
        userId: adminUser.id,
        userName: adminUser.name,
        userEmail: adminUser.email,
        action: "CREATE",
        entity: "LabNotice",
        entityId: notice.id,
        details: {
          title: notice.title,
          category: notice.category,
          priority: notice.priority,
          targetAudience: notice.targetAudience,
          pinned: notice.pinned,
        },
      },
    });

    invalidateCache(CACHE_TAGS.NOTICES);

    return {
      success: true,
      message: "Notice posted successfully.",
      notice,
    };
  } catch (error: unknown) {
    return {
      success: false,
      error: formatActionError(error, "Failed to create notice."),
    };
  }
}

/**
 * Super Admin / Editor: Update an existing notice.
 */
export async function updateNoticeAction(id: string, input: Partial<NoticeInput>) {
  try {
    const adminUser = await requireRole([Role.SUPER_ADMIN, Role.EDITOR]);
    const validated = noticeSchema.partial().parse(input);

    const existing = await db.labNotice.findUnique({ where: { id } });
    if (!existing) {
      return { success: false, error: "Notice not found." };
    }

    const updated = await db.labNotice.update({
      where: { id },
      data: {
        ...(input.title !== undefined && validated.title !== undefined && { title: validated.title }),
        ...(input.content !== undefined && validated.content !== undefined && { content: validated.content }),
        ...(input.category !== undefined && validated.category !== undefined && { category: validated.category }),
        ...(input.priority !== undefined && validated.priority !== undefined && { priority: validated.priority }),
        ...(input.targetAudience !== undefined &&
          validated.targetAudience !== undefined && { targetAudience: validated.targetAudience }),
        ...(input.pinned !== undefined && validated.pinned !== undefined && { pinned: validated.pinned }),
        ...(input.published !== undefined && validated.published !== undefined && { published: validated.published }),
        ...(input.expiresAt !== undefined && {
          expiresAt: parseNoticeExpiry(validated.expiresAt),
        }),
        ...(input.authorName !== undefined && { authorName: validated.authorName?.trim() || null }),
        ...(input.imageUrl !== undefined && { imageUrl: validated.imageUrl || null }),
        ...(input.attachmentUrl !== undefined && { attachmentUrl: validated.attachmentUrl || null }),
        ...(input.attachmentName !== undefined && {
          attachmentName: validated.attachmentName?.trim() || null,
        }),
      },
    });

    await db.auditLog.create({
      data: {
        userId: adminUser.id,
        userName: adminUser.name,
        userEmail: adminUser.email,
        action: "UPDATE",
        entity: "LabNotice",
        entityId: id,
        details: { title: updated.title },
      },
    });

    invalidateCache(CACHE_TAGS.NOTICES);

    return {
      success: true,
      message: "Notice updated successfully.",
      notice: updated,
    };
  } catch (error: unknown) {
    return {
      success: false,
      error: formatActionError(error, "Failed to update notice."),
    };
  }
}

/**
 * Super Admin / Editor: Delete a notice.
 */
export async function deleteNoticeAction(id: string) {
  try {
    const adminUser = await requireRole([Role.SUPER_ADMIN, Role.EDITOR]);

    const notice = await db.labNotice.findUnique({ where: { id } });
    if (!notice) {
      return { success: false, error: "Notice not found." };
    }

    await db.labNotice.delete({ where: { id } });

    await db.auditLog.create({
      data: {
        userId: adminUser.id,
        userName: adminUser.name,
        userEmail: adminUser.email,
        action: "DELETE",
        entity: "LabNotice",
        entityId: id,
        details: { title: notice.title },
      },
    });

    invalidateCache(CACHE_TAGS.NOTICES);

    return { success: true, message: "Notice deleted successfully." };
  } catch (error: unknown) {
    return {
      success: false,
      error: formatActionError(error, "Failed to delete notice."),
    };
  }
}

/**
 * Super Admin / Editor: Toggle pinned status of a notice (with audit trail).
 */
export async function togglePinNoticeAction(id: string) {
  try {
    const adminUser = await requireRole([Role.SUPER_ADMIN, Role.EDITOR]);

    const notice = await db.labNotice.findUnique({ where: { id } });
    if (!notice) {
      return { success: false, error: "Notice not found." };
    }

    const updated = await db.labNotice.update({
      where: { id },
      data: { pinned: !notice.pinned },
    });

    await db.auditLog.create({
      data: {
        userId: adminUser.id,
        userName: adminUser.name,
        userEmail: adminUser.email,
        action: "UPDATE",
        entity: "LabNotice",
        entityId: id,
        details: { title: notice.title, pinned: updated.pinned },
      },
    });

    invalidateCache(CACHE_TAGS.NOTICES);

    return {
      success: true,
      message: updated.pinned ? "Notice pinned to top of portal." : "Notice unpinned.",
      pinned: updated.pinned,
    };
  } catch (error: unknown) {
    return {
      success: false,
      error: formatActionError(error, "Failed to toggle pin status."),
    };
  }
}

/**
 * Super Admin / Editor: Toggle published visibility status (with audit trail).
 */
export async function togglePublishNoticeAction(id: string) {
  try {
    const adminUser = await requireRole([Role.SUPER_ADMIN, Role.EDITOR]);

    const notice = await db.labNotice.findUnique({ where: { id } });
    if (!notice) {
      return { success: false, error: "Notice not found." };
    }

    const updated = await db.labNotice.update({
      where: { id },
      data: { published: !notice.published },
    });

    await db.auditLog.create({
      data: {
        userId: adminUser.id,
        userName: adminUser.name,
        userEmail: adminUser.email,
        action: updated.published ? "PUBLISH" : "UNPUBLISH",
        entity: "LabNotice",
        entityId: id,
        details: { title: notice.title, published: updated.published },
      },
    });

    invalidateCache(CACHE_TAGS.NOTICES);

    return {
      success: true,
      message: updated.published ? "Notice published and visible in portal." : "Notice unpublished.",
      published: updated.published,
    };
  } catch (error: unknown) {
    return {
      success: false,
      error: formatActionError(error, "Failed to toggle published status."),
    };
  }
}

/**
 * Fetch notices for the Admin Management Console.
 */
export async function getAllAdminNoticesAction() {
  try {
    await requireRole([Role.SUPER_ADMIN, Role.EDITOR]);

    const notices = await db.labNotice.findMany({
      orderBy: [{ pinned: "desc" }, { createdAt: "desc" }],
      take: 200,
    });

    return { success: true, data: notices };
  } catch (error: unknown) {
    console.error("Get admin notices error:", error);
    return { success: false, data: [] };
  }
}

async function fetchDirectPublishedNotices(userRole: Role) {
  const audienceFilter =
    userRole === Role.FACULTY
      ? { in: [NoticeAudience.ALL, NoticeAudience.FACULTY_ONLY] }
      : userRole === Role.STUDENT
      ? { in: [NoticeAudience.ALL, NoticeAudience.STUDENTS_ONLY] }
      : undefined;

  return await db.labNotice.findMany({
    where: {
      published: true,
      ...(audienceFilter ? { targetAudience: audienceFilter } : {}),
    },
    orderBy: [{ pinned: "desc" }, { priority: "desc" }, { createdAt: "desc" }],
    take: 50,
  });
}

const getCachedPublishedNoticesByRole = (userRole: Role) =>
  unstable_cache(
    () => fetchDirectPublishedNotices(userRole),
    [`active-portal-notices-${userRole}`],
    {
      tags: [CACHE_TAGS.NOTICES],
      revalidate: 180,
    }
  )();

/**
 * Fetch active, published notices for the authenticated Portal user.
 * Always derives targetAudience strictly from the verified server session role
 * and filters out expired notices dynamically at read time.
 */
export async function getActivePortalNoticesAction(_ignoredRole?: Role) {
  void _ignoredRole;
  try {
    const user = await requireAuth();
    let notices;
    try {
      notices = await getCachedPublishedNoticesByRole(user.role);
    } catch {
      notices = await fetchDirectPublishedNotices(user.role);
    }

    const now = Date.now();
    const activeNotices = notices
      .filter((n) => !n.expiresAt || new Date(n.expiresAt).getTime() > now)
      .slice(0, 30);

    return { success: true, data: activeNotices };
  } catch (error) {
    console.error("Get portal notices error:", error);
    return { success: false, data: [] };
  }
}
