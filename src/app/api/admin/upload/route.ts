import { NextResponse } from "next/server";
import { promises as fs } from "fs";
import path from "path";
import crypto from "crypto";
import sharp, { type Metadata } from "sharp";
import { v2 as cloudinary, UploadApiResponse } from "cloudinary";
import { db } from "@/lib/db";
import { AuthError, requireRole } from "@/lib/auth-guard";
import { Role } from "@prisma/client";
import {
  deleteFromSupabaseStorage,
  isSupabaseStorageConfigured,
  uploadToSupabaseStorage,
} from "@/lib/supabase";
import { verifyRequestOrigin } from "@/lib/csrf";

export const dynamic = "force-dynamic";

// Maximum allowed raw upload size: 12 MB
const MAX_RAW_FILE_SIZE = 12 * 1024 * 1024;

// Strict allowlist of upload folders (prevents root writes or path traversal)
const ALLOWED_FOLDERS = new Set([
  "activities",
  "banners",
  "blog",
  "branding",
  "campus",
  "equipment",
  "facilities",
  "gallery",
  "innovations",
  "instruments",
  "lab",
  "notices",
  "pillars",
  "projects",
  "research",
  "research-areas",
  "settings",
  "team",
]);

/**
 * Inspects file magic bytes to allow only raster image formats (JPEG, PNG, WebP, GIF, AVIF/HEIF).
 * Blocks SVG, HTML, PDF, and arbitrary binary payloads before invoking Sharp/libvips.
 */
function hasAllowedImageMagicBytes(buf: Buffer): boolean {
  if (buf.length < 12) return false;
  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return true;
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return true;
  }
  // GIF: GIF87a or GIF89a
  const head6 = buf.subarray(0, 6).toString("ascii");
  if (head6 === "GIF87a" || head6 === "GIF89a") return true;
  // WebP: RIFF....WEBP
  if (
    buf.subarray(0, 4).toString("ascii") === "RIFF" &&
    buf.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return true;
  }
  // AVIF / HEIF ISO BMFF: ....ftyp(avif|avis|heic|heix|mif1)
  if (buf.subarray(4, 8).toString("ascii") === "ftyp") {
    const brand = buf.subarray(8, 12).toString("ascii");
    if (["avif", "avis", "heic", "heix", "mif1"].includes(brand)) return true;
  }
  return false;
}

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

async function uploadToCloudinary(
  buffer: Buffer,
  folder: string,
  publicId: string
): Promise<UploadApiResponse> {
  return new Promise((resolve, reject) => {
    const uploadStream = cloudinary.uploader.upload_stream(
      {
        folder: `btib_lab/${folder}`,
        public_id: publicId,
        resource_type: "image",
        format: "webp",
      },
      (error, result) => {
        if (error || !result) {
          reject(error || new Error("Cloudinary upload failed"));
        } else {
          resolve(result);
        }
      }
    );

    uploadStream.end(buffer);
  });
}

export async function POST(req: Request) {
  try {
    if (!verifyRequestOrigin(req)) {
      return NextResponse.json({ message: "Forbidden cross-origin request" }, { status: 403 });
    }

    const user = await requireRole([Role.SUPER_ADMIN, Role.EDITOR]);

    const contentLengthHeader = req.headers.get("content-length");
    if (contentLengthHeader) {
      const contentLength = Number(contentLengthHeader);
      if (Number.isFinite(contentLength) && contentLength > MAX_RAW_FILE_SIZE + 1024 * 1024) {
        return NextResponse.json(
          { message: "Upload payload exceeds maximum allowed size (12MB)." },
          { status: 413 }
        );
      }
    }

    const formData = await req.formData();
    const file = formData.get("file") as File | null;
    const rawFolder = ((formData.get("folder") as string) || "activities").toLowerCase().trim();
    const customAlt = ((formData.get("alt") as string) || "").trim().slice(0, 300);

    if (!file) {
      return NextResponse.json({ message: "No file provided" }, { status: 400 });
    }

    if (file.size === 0 || file.size > MAX_RAW_FILE_SIZE) {
      return NextResponse.json(
        { message: "File must be non-empty and under 12MB." },
        { status: 400 }
      );
    }

    const bytes = await file.arrayBuffer();
    const inputBuffer = Buffer.from(bytes);

    if (!hasAllowedImageMagicBytes(inputBuffer)) {
      return NextResponse.json(
        {
          message:
            "Unsupported image format. Please upload a valid JPEG, PNG, WebP, GIF, or AVIF image.",
        },
        { status: 400 }
      );
    }

    const originalSizeKb = Math.round(inputBuffer.length / 1024);

    // Enforce strict folder allowlist
    const cleanedFolder = rawFolder.replace(/[^a-z0-9_-]/g, "");
    const sanitizedFolder = ALLOWED_FOLDERS.has(cleanedFolder) ? cleanedFolder : "activities";

    const uniqueSuffix = crypto.randomUUID().slice(0, 12);
    const safeBaseName = file.name
      .replace(/\.[^/.]+$/, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .slice(0, 40)
      .replace(/^-|-$/g, "");

    const outputFilename = `${safeBaseName || "img"}-${Date.now()}-${uniqueSuffix}`;

    // Cap pixel count to prevent decompression bomb OOM attacks
    let compressedBuffer: Buffer;
    let metadata: Metadata;
    try {
      const sharpInstance = sharp(inputBuffer, {
        limitInputPixels: 40_000_000,
        sequentialRead: true,
        animated: false,
      })
        .rotate()
        .resize({
          width: 1800,
          height: 1400,
          fit: "inside",
          withoutEnlargement: true,
        })
        .webp({
          quality: 84,
          effort: 5,
        });

      compressedBuffer = await sharpInstance.toBuffer();
      metadata = await sharp(compressedBuffer).metadata();
    } catch (sharpErr) {
      console.error("Sharp image decode/optimization error:", sharpErr);
      return NextResponse.json(
        {
          message:
            "Could not process this image file. Please try a standard JPEG, PNG, or WebP photo.",
        },
        { status: 400 }
      );
    }
    const compressedSizeKb = Math.round(compressedBuffer.length / 1024);
    let publicUrl = "";
    let cloudPublicId = `local_${sanitizedFolder}_${outputFilename}`;
    let storageProvider: "supabase" | "cloudinary" | "local" = "local";
    let localFilePath: string | null = null;

    if (isSupabaseStorageConfigured()) {
      try {
        const storagePath = `${sanitizedFolder}/${outputFilename}.webp`;
        const supabaseRes = await uploadToSupabaseStorage(
          compressedBuffer,
          storagePath,
          "image/webp"
        );
        publicUrl = supabaseRes.publicUrl;
        cloudPublicId = `supabase_${supabaseRes.path}`;
        storageProvider = "supabase";
      } catch (supabaseErr) {
        console.error("Supabase storage upload failed, checking fallbacks:", supabaseErr);
        if (!hasCloudinary && process.env.NODE_ENV === "production") {
          throw supabaseErr;
        }
      }
    }

    if (!publicUrl && hasCloudinary) {
      const cloudRes = await uploadToCloudinary(compressedBuffer, sanitizedFolder, outputFilename);
      publicUrl = cloudRes.secure_url;
      cloudPublicId = cloudRes.public_id;
      storageProvider = "cloudinary";
    }

    if (!publicUrl) {
      try {
        const uploadDir = path.join(process.cwd(), "public", "uploads", sanitizedFolder);
        await fs.mkdir(uploadDir, { recursive: true });
        localFilePath = path.join(uploadDir, `${outputFilename}.webp`);
        await fs.writeFile(localFilePath, compressedBuffer);
        publicUrl = `/uploads/${sanitizedFolder}/${outputFilename}.webp`;
        storageProvider = "local";
      } catch (fsErr) {
        console.error("Local filesystem write failed on serverless:", fsErr);
        return NextResponse.json(
          {
            message:
              "Storage error: Could not persist uploaded file. Please configure Supabase Storage or Cloudinary credentials.",
          },
          { status: 500 }
        );
      }
    }

    // Record upload in Media DB; roll back uploaded storage blob if DB insert fails
    try {
      const media = await db.media.create({
        data: {
          cloudinaryId: cloudPublicId,
          url: publicUrl,
          width: metadata.width || 1200,
          height: metadata.height || 800,
          format: "webp",
          bytes: compressedBuffer.length,
          alt: customAlt || file.name.replace(/\.[^/.]+$/, "").slice(0, 200) || "Lab asset",
          folder: sanitizedFolder,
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
          details: {
            url: publicUrl,
            storage: storageProvider,
            folder: sanitizedFolder,
            sizeKb: compressedSizeKb,
            originalSizeKb,
            compressionRatio:
              originalSizeKb > 0
                ? `${Math.round((1 - compressedSizeKb / originalSizeKb) * 100)}%`
                : "0%",
          },
        },
      });
    } catch (dbErr) {
      console.error("Failed to persist media record, rolling back uploaded blob:", dbErr);
      if (storageProvider === "supabase") {
        await deleteFromSupabaseStorage(publicUrl).catch(() => {});
      } else if (storageProvider === "cloudinary" && hasCloudinary) {
        await cloudinary.uploader.destroy(cloudPublicId).catch(() => {});
      } else if (storageProvider === "local" && localFilePath) {
        await fs.unlink(localFilePath).catch(() => {});
      }
      return NextResponse.json(
        { message: "Could not register uploaded media in database. Please try again." },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      url: publicUrl,
      filename: `${outputFilename}.webp`,
      sizeKb: compressedSizeKb,
      originalSizeKb,
      savedPercent:
        originalSizeKb > 0 ? Math.round((1 - compressedSizeKb / originalSizeKb) * 100) : 0,
      width: metadata.width,
      height: metadata.height,
      format: "webp",
      storage: storageProvider,
    });
  } catch (error: unknown) {
    if (error instanceof AuthError) {
      return NextResponse.json({ message: error.message }, { status: error.statusCode });
    }
    console.error("Direct image upload error:", error);
    const detail =
      error instanceof Error && error.message.startsWith("Supabase Storage")
        ? error.message
        : "Image upload and optimization failed.";
    return NextResponse.json({ message: detail }, { status: 500 });
  }
}
