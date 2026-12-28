"use server";

import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth-guard";
import {
  siteSettingSchema,
  siteSettingPatchSchema,
  contentBlockSchema,
  type SiteSettingInput,
  type SiteSettingPatchInput,
  type ContentBlockInput,
} from "@/server/validators/schemas";
import { invalidateCache, CACHE_TAGS } from "@/server/cache";
import { formatActionError } from "@/lib/action-error";
import { logAuditAsync } from "@/lib/audit";
import { Role, Prisma } from "@prisma/client";

export async function updateSiteSettings(input: SiteSettingInput) {
  try {
    const user = await requireRole([Role.SUPER_ADMIN]);
    const validated = siteSettingSchema.parse(input);

    const jsonData = {
      bannerImages:
        validated.bannerImages !== undefined
          ? validated.bannerImages === null
            ? Prisma.DbNull
            : (validated.bannerImages as Prisma.InputJsonValue)
          : undefined,
      socialLinks:
        validated.socialLinks !== undefined
          ? validated.socialLinks === null
            ? Prisma.DbNull
            : (validated.socialLinks as Prisma.InputJsonValue)
          : undefined,
      defaultSeo:
        validated.defaultSeo !== undefined
          ? validated.defaultSeo === null
            ? Prisma.DbNull
            : (validated.defaultSeo as Prisma.InputJsonValue)
          : undefined,
    };

    const updated = await db.siteSetting.upsert({
      where: { id: "singleton" },
      update: {
        ...validated,
        ...jsonData,
      },
      create: {
        id: "singleton",
        ...validated,
        ...jsonData,
      },
    });

    logAuditAsync({
      userId: user.id,
      userName: user.name,
      userEmail: user.email,
      action: "UPDATE",
      entity: "SiteSetting",
      entityId: "singleton",
      details: { labName: updated.labName },
    });

    invalidateCache(CACHE_TAGS.SETTINGS);
    return { success: true, data: updated };
  } catch (error) {
    throw new Error(formatActionError(error, "Failed to update site settings"));
  }
}

/**
 * Partially updates SiteSetting fields so editing one section (e.g. Home Hero
 * or Branding Logos) never overwrites unrelated settings fields.
 */
export async function patchSiteSettings(input: SiteSettingPatchInput) {
  try {
    const user = await requireRole([Role.SUPER_ADMIN]);
    const validated = siteSettingPatchSchema.parse(input);

    const updateData: Prisma.SiteSettingUpdateInput = {};
    for (const [key, value] of Object.entries(validated)) {
      if (value === undefined) continue;
      if (key === "bannerImages" || key === "socialLinks" || key === "defaultSeo") {
        (updateData as Record<string, unknown>)[key] =
          value === null ? Prisma.DbNull : (value as Prisma.InputJsonValue);
      } else {
        (updateData as Record<string, unknown>)[key] = value;
      }
    }

    const updatedFieldNames = Object.keys(updateData);
    if (updatedFieldNames.length === 0) {
      const existing = await db.siteSetting.findUnique({ where: { id: "singleton" } });
      return { success: true, data: existing };
    }

    const existing = await db.siteSetting.findUnique({
      where: { id: "singleton" },
      select: { id: true },
    });

    const updated = existing
      ? await db.siteSetting.update({
          where: { id: "singleton" },
          data: updateData,
        })
      : await db.siteSetting.create({
          data: {
            id: "singleton",
            ...(updateData as Omit<Prisma.SiteSettingCreateInput, "id">),
          },
        });

    logAuditAsync({
      userId: user.id,
      userName: user.name,
      userEmail: user.email,
      action: "UPDATE",
      entity: "SiteSetting",
      entityId: "singleton",
      details: { updatedFields: updatedFieldNames },
    });

    invalidateCache(CACHE_TAGS.SETTINGS);
    return { success: true, data: updated };
  } catch (error) {
    throw new Error(formatActionError(error, "Failed to update site settings"));
  }
}

export async function updateContentBlock(input: ContentBlockInput) {
  try {
    const user = await requireRole([Role.SUPER_ADMIN, Role.EDITOR]);
    const validated = contentBlockSchema.parse(input);

    const updated = await db.contentBlock.upsert({
      where: { key: validated.key },
      update: {
        title: validated.title,
        content: validated.content as Prisma.InputJsonValue,
      },
      create: {
        key: validated.key,
        title: validated.title,
        content: validated.content as Prisma.InputJsonValue,
      },
    });

    logAuditAsync({
      userId: user.id,
      userName: user.name,
      userEmail: user.email,
      action: "UPDATE",
      entity: "ContentBlock",
      entityId: updated.id,
      details: { key: updated.key },
    });

    invalidateCache(CACHE_TAGS.CONTENT_BLOCKS);
    return { success: true, data: updated };
  } catch (error) {
    throw new Error(formatActionError(error, "Failed to update content block"));
  }
}
