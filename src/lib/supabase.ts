import { createClient, SupabaseClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || "";

// Require server-side service role key for privileged storage operations
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || "";

export const BUCKET_NAME = process.env.SUPABASE_STORAGE_BUCKET || "media";

let _client: SupabaseClient | null = null;

export function getSupabaseClient(): SupabaseClient | null {
  if (!supabaseServiceKey || !supabaseUrl) {
    return null;
  }
  if (!_client) {
    _client = createClient(supabaseUrl, supabaseServiceKey, {
      auth: { persistSession: false },
    });
  }
  return _client;
}

export function isSupabaseStorageConfigured(): boolean {
  return Boolean(supabaseUrl && supabaseServiceKey);
}

/**
 * Uploads an optimized buffer directly to the Supabase Storage bucket.
 * Uses upsert: false with unique filenames to avoid overwriting existing assets.
 */
export async function uploadToSupabaseStorage(
  buffer: Buffer,
  filePath: string,
  contentType = "image/webp"
): Promise<{ publicUrl: string; path: string }> {
  const client = getSupabaseClient();
  if (!client) {
    throw new Error(
      "Supabase storage is not configured. Please add NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY to your environment."
    );
  }

  const cleanPath = filePath
    .replace(/^\/+/, "")
    .replace(/\/+/g, "/")
    .replace(/\.\./g, "");

  const { error: uploadError } = await client.storage
    .from(BUCKET_NAME)
    .upload(cleanPath, buffer, {
      contentType,
      upsert: false,
      cacheControl: "31536000",
    });

  if (uploadError) {
    if (uploadError.message?.toLowerCase().includes("bucket not found")) {
      const { error: bucketError } = await client.storage.createBucket(
        BUCKET_NAME,
        {
          public: true,
          fileSizeLimit: 10 * 1024 * 1024,
        }
      );
      if (!bucketError) {
        const { error: retryError } = await client.storage
          .from(BUCKET_NAME)
          .upload(cleanPath, buffer, {
            contentType,
            upsert: false,
            cacheControl: "31536000",
          });
        if (retryError) {
          throw new Error(`Failed to upload to Supabase Storage: ${retryError.message}`);
        }
      } else {
        throw new Error(
          `Supabase storage bucket '${BUCKET_NAME}' was not found and could not be auto-created.`
        );
      }
    } else {
      throw new Error(`Supabase Storage upload error: ${uploadError.message}`);
    }
  }

  const { data } = client.storage.from(BUCKET_NAME).getPublicUrl(cleanPath);

  return {
    publicUrl: data.publicUrl,
    path: cleanPath,
  };
}

/**
 * Removes an image from Supabase Storage by its file path or public URL.
 * Strips query parameters / fragments and blocks path traversal.
 */
export async function deleteFromSupabaseStorage(urlOrPath: string): Promise<boolean> {
  const client = getSupabaseClient();
  if (!client) return false;

  try {
    let filePath = urlOrPath;

    const marker = `/storage/v1/object/public/${BUCKET_NAME}/`;
    if (urlOrPath.includes(marker)) {
      filePath = urlOrPath.split(marker)[1];
    }

    // Strip query parameters and URL fragments before decoding
    filePath = decodeURIComponent(filePath.split("?")[0].split("#")[0]).replace(/^\/+/, "");

    if (!filePath || filePath.includes("..")) return false;

    const { error } = await client.storage.from(BUCKET_NAME).remove([filePath]);
    if (error) {
      console.warn("Could not delete file from Supabase storage:", error.message);
      return false;
    }
    return true;
  } catch (err) {
    console.error("Error deleting from Supabase storage:", err);
    return false;
  }
}
