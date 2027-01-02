import { NextResponse } from "next/server";
import { promises as fs } from "fs";
import path from "path";
import crypto from "crypto";
import { z } from "zod";
import { v2 as cloudinary } from "cloudinary";
import { db } from "@/lib/db";
import { AuthError, requireRole } from "@/lib/auth-guard";
import { Role } from "@prisma/client";
import { deleteFromSupabaseStorage } from "@/lib/supabase";
import { verifyRequestOrigin } from "@/lib/csrf";
import { isSafeAssetOrLinkUrl } from "@/server/validators/schemas";

const hasCloudinary = Boolean(
  process.env.CLOUDINARY_CLOUD_NAME &&
    process.env.CLOUDINARY_API_KEY &&
    process.env.CLOUDINARY_API_SECRET &&
    !process.env.CLOUDINARY_API_KEY.includes("your-") &&
    !process.env.CLOUDINARY_CLOUD_NAME.includes("your-") &&
    !process.env.CLOUDINARY_API_SECRET.includes("your-")
);

if (hasCloudinary) {
  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
    secure: true,
  });
}

const registerMediaSchema = z.object({
  url: z
    .string()
    .trim()
    .min(1, "Image URL is required")
    .max(2048)
    .refine(isSafeAssetOrLinkUrl, "URL must be a relative path or valid http(s) URL"),
  alt: z.string().trim().min(1, "Alt text is required").max(300),
  folder: z.string().trim().max(64).optional(),
});

export async function GET(req: Request) {
  try {
    await requireRole([Role.SUPER_ADMIN, Role.EDITOR]);
    const { searchParams } = new URL(req.url);
    const folder = searchParams.get("folder")?.trim();
    const q = searchParams.get("q")?.trim();

    const items = await db.media.findMany({
      where: {
        ...(folder && folder !== "all" ? { folder } : {}),
        ...(q
          ? {
              OR: [
                { alt: { contains: q, mode: "insensitive" } },
                { url: { contains: q, mode: "insensitive" } },
                { folder: { contains: q, mode: "insensitive" } },
              ],
            }
          : {}),
      },
      orderBy: { createdAt: "desc" },
      take: 120,
    });

    return NextResponse.json({ items });
  } catch (error: unknown) {
    if (error instanceof AuthError) {
      return NextResponse.json({ message: error.message }, { status: error.statusCode });
    }
    console.error("Media list error:", error);
    return NextResponse.json({ message: "Error loading media library" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    if (!verifyRequestOrigin(req)) {
      return NextResponse.json({ message: "Forbidden cross-origin request" }, { status: 403 });
    }

    const user = await requireRole([Role.SUPER_ADMIN, Role.EDITOR]);
    const body = await req.json();
    const parsed = registerMediaSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { message: parsed.error.errors[0]?.message || "Invalid media input" },
        { status: 400 }
      );
    }

    const { url, alt } = parsed.data;
    const cleanUrlWithoutQuery = url.split("?")[0].split("#")[0];
    const ext = cleanUrlWithoutQuery.split(".").pop()?.toLowerCase();
    const safeFormat = ext && ext.length <= 10 && /^[a-z0-9]+$/.test(ext) ? ext : "jpg";
    const cloudinaryId = `media_${crypto.randomUUID().slice(0, 12)}`;

    const media = await db.media.create({
      data: {
        cloudinaryId,
        url,
        width: 1200,
        height: 800,
        format: safeFormat,
        bytes: 102400,
        alt,
      },
    });

    await db.auditLog.create({
      data: {
        userId: user.id,
        userName: user.name,
        userEmail: user.email,
        action: "CREATE",
        entity: "Media",
        entityId: media.id,
        details: { alt: media.alt, url: media.url },
      },
    });

    return NextResponse.json(media);
  } catch (error: unknown) {
    if (error instanceof AuthError) {
      return NextResponse.json({ message: error.message }, { status: error.statusCode });
    }
    console.error("Media registration error:", error);
    return NextResponse.json({ message: "Error saving media" }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    if (!verifyRequestOrigin(req)) {
      return NextResponse.json({ message: "Forbidden cross-origin request" }, { status: 403 });
    }

    const user = await requireRole([Role.SUPER_ADMIN, Role.EDITOR]);
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");

    if (!id) {
      return NextResponse.json({ message: "Media ID required" }, { status: 400 });
    }

    const media = await db.media.findUnique({ where: { id } });
    if (!media) {
      return NextResponse.json({ message: "Media not found" }, { status: 404 });
    }

    // Match against canonical URL (strip query/hash so query-param bypasses cannot delete in-use assets)
    const canonicalUrl = media.url.split("?")[0].split("#")[0];
    const urlVariants = Array.from(new Set([media.url, canonicalUrl]));

    // Safe deletion guard: check EVERY table & JSON/HTML field referencing images
    const [
      projectWithImage,
      areaWithImage,
      galleryImageWithUrl,
      albumWithCover,
      memberWithPhoto,
      equipmentWithImage,
      activityWithCover,
      blogWithCover,
      blogWithInline,
      noticeWithAsset,
      studentWithIdCard,
      siteSettings,
      contentBlocks,
    ] = await Promise.all([
      db.project.findFirst({ where: { coverImage: { in: urlVariants } }, select: { id: true } }),
      db.researchArea.findFirst({ where: { coverImage: { in: urlVariants } }, select: { id: true } }),
      db.galleryImage.findFirst({ where: { url: { in: urlVariants } }, select: { id: true } }),
      db.galleryAlbum.findFirst({ where: { coverImage: { in: urlVariants } }, select: { id: true } }),
      db.teamMember.findFirst({ where: { photoUrl: { in: urlVariants } }, select: { id: true } }),
      db.equipment.findFirst({ where: { imageUrl: { in: urlVariants } }, select: { id: true } }),
      db.activity.findFirst({ where: { coverImage: { in: urlVariants } }, select: { id: true } }),
      db.blogPost.findFirst({ where: { coverImage: { in: urlVariants } }, select: { id: true } }),
      db.blogPost.findFirst({
        where: { bodyHtml: { contains: canonicalUrl } },
        select: { id: true },
      }),
      db.labNotice.findFirst({
        where: {
          OR: [{ imageUrl: { in: urlVariants } }, { attachmentUrl: { in: urlVariants } }],
        },
        select: { id: true },
      }),
      db.studentProfile.findFirst({
        where: { idCardPhotoUrl: { in: urlVariants } },
        select: { id: true },
      }),
      db.siteSetting.findUnique({ where: { id: "singleton" } }),
      db.contentBlock.findMany({ select: { key: true, content: true } }),
    ]);

    const referencedInSettings = siteSettings
      ? JSON.stringify(siteSettings).includes(canonicalUrl)
      : false;
    const referencedInBlocks = contentBlocks.some((b) =>
      JSON.stringify(b.content).includes(canonicalUrl)
    );

    if (
      projectWithImage ||
      areaWithImage ||
      galleryImageWithUrl ||
      albumWithCover ||
      memberWithPhoto ||
      equipmentWithImage ||
      activityWithCover ||
      blogWithCover ||
      blogWithInline ||
      noticeWithAsset ||
      studentWithIdCard ||
      referencedInSettings ||
      referencedInBlocks
    ) {
      let referencedIn = "an active section";
      if (referencedInSettings || referencedInBlocks) referencedIn = "Site Settings / Editorial Blocks";
      else if (noticeWithAsset) referencedIn = "Lab Notices";
      else if (studentWithIdCard) referencedIn = "Student Profiles";
      else if (galleryImageWithUrl || albumWithCover) referencedIn = "Photo Gallery";
      else if (projectWithImage) referencedIn = "Projects";
      else if (areaWithImage) referencedIn = "Research Areas";
      else if (memberWithPhoto) referencedIn = "Team Roster";
      else if (equipmentWithImage) referencedIn = "Equipment";
      else if (activityWithCover) referencedIn = "Activities";
      else if (blogWithCover || blogWithInline) referencedIn = "News & Blog";

      return NextResponse.json(
        {
          message: `Cannot delete media: this asset is currently referenced in ${referencedIn}. Please remove it there first.`,
        },
        { status: 409 }
      );
    }

    // Delete underlying blob only when no other Media row points to the same canonical URL
    const duplicateMediaCount = await db.media.count({
      where: {
        id: { not: media.id },
        url: { startsWith: canonicalUrl },
      },
    });

    if (duplicateMediaCount === 0) {
      if (canonicalUrl.includes(".supabase.co/storage/v1/object/public/")) {
        await deleteFromSupabaseStorage(canonicalUrl);
      } else if (
        canonicalUrl.includes("res.cloudinary.com") &&
        hasCloudinary &&
        !media.cloudinaryId.startsWith("media_") &&
        !media.cloudinaryId.startsWith("local_")
      ) {
        await cloudinary.uploader.destroy(media.cloudinaryId).catch((e) => {
          console.warn("Could not delete Cloudinary asset:", e);
        });
      } else if (canonicalUrl.startsWith("/uploads/")) {
        const uploadsRoot = path.resolve(process.cwd(), "public", "uploads");
        const resolvedTarget = path.resolve(
          process.cwd(),
          "public",
          canonicalUrl.replace(/^\/+/, "")
        );
        if (resolvedTarget.startsWith(uploadsRoot + path.sep)) {
          await fs.unlink(resolvedTarget).catch(() => {});
        }
      }
    }

    await db.media.delete({ where: { id } });

    await db.auditLog.create({
      data: {
        userId: user.id,
        userName: user.name,
        userEmail: user.email,
        action: "DELETE",
        entity: "Media",
        entityId: id,
        details: { url: media.url },
      },
    });

    return NextResponse.json({ success: true });
  } catch (error: unknown) {
    if (error instanceof AuthError) {
      return NextResponse.json({ message: error.message }, { status: error.statusCode });
    }
    console.error("Media deletion error:", error);
    return NextResponse.json({ message: "Error deleting media" }, { status: 500 });
  }
}
