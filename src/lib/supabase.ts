const supabaseUrl = (process.env.NEXT_PUBLIC_SUPABASE_URL || "").replace(/\/+$/, "");

// Require server-side service role key for privileged storage operations
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || "";

export const BUCKET_NAME = process.env.SUPABASE_STORAGE_BUCKET || "media";

export function isSupabaseStorageConfigured(): boolean {
  return Boolean(supabaseUrl && supabaseServiceKey);
}

function encodeStoragePath(cleanPath: string): string {
  return cleanPath
    .split("/")
    .filter(Boolean)
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

function buildPublicUrl(cleanPath: string): string {
  return `${supabaseUrl}/storage/v1/object/public/${encodeURIComponent(
    BUCKET_NAME
  )}/${encodeStoragePath(cleanPath)}`;
}

async function ensureBucketExists(): Promise<boolean> {
  const res = await fetch(`${supabaseUrl}/storage/v1/bucket`, {
    method: "POST",
    headers: {
      apikey: supabaseServiceKey,
      Authorization: `Bearer ${supabaseServiceKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      id: BUCKET_NAME,
      name: BUCKET_NAME,
      public: true,
      file_size_limit: 12 * 1024 * 1024,
    }),
  });
  return res.ok || res.status === 409;
}

/**
 * Uploads an optimized buffer directly to Supabase Storage via the Storage REST API.
 * Avoids `@supabase/supabase-js` RealtimeClient initialization which throws on Node.js 20
 * without a global WebSocket implementation.
 */
export async function uploadToSupabaseStorage(
  buffer: Buffer,
  filePath: string,
  contentType = "image/webp"
): Promise<{ publicUrl: string; path: string }> {
  if (!isSupabaseStorageConfigured()) {
    throw new Error(
      "Supabase storage is not configured. Please add NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY to your environment."
    );
  }

  const cleanPath = filePath
    .replace(/^\/+/, "")
    .replace(/\/+/g, "/")
    .replace(/\.\./g, "");

  const uploadUrl = `${supabaseUrl}/storage/v1/object/${encodeURIComponent(
    BUCKET_NAME
  )}/${encodeStoragePath(cleanPath)}`;

  const performUpload = () =>
    fetch(uploadUrl, {
      method: "POST",
      headers: {
        apikey: supabaseServiceKey,
        Authorization: `Bearer ${supabaseServiceKey}`,
        "Content-Type": contentType,
        "Cache-Control": "31536000",
        "x-upsert": "false",
      },
      body: new Uint8Array(buffer),
    });

  let res = await performUpload();

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    if (res.status === 404 || errText.toLowerCase().includes("bucket not found")) {
      const created = await ensureBucketExists();
      if (created) {
        res = await performUpload();
      }
      if (!res.ok) {
        const retryErr = await res.text().catch(() => "");
        throw new Error(
          `Supabase Storage upload failed (${res.status}): ${retryErr || "Bucket unavailable"}`
        );
      }
    } else {
      throw new Error(
        `Supabase Storage upload error (${res.status}): ${errText || res.statusText}`
      );
    }
  }

  return {
    publicUrl: buildPublicUrl(cleanPath),
    path: cleanPath,
  };
}

/**
 * Removes an image from Supabase Storage by its file path or public URL via Storage REST API.
 * Strips query parameters / fragments and blocks path traversal.
 */
export async function deleteFromSupabaseStorage(urlOrPath: string): Promise<boolean> {
  if (!isSupabaseStorageConfigured()) return false;

  try {
    let filePath = urlOrPath;

    const marker = `/storage/v1/object/public/${BUCKET_NAME}/`;
    if (urlOrPath.includes(marker)) {
      filePath = urlOrPath.split(marker)[1];
    }

    filePath = decodeURIComponent(filePath.split("?")[0].split("#")[0]).replace(/^\/+/, "");

    if (!filePath || filePath.includes("..")) return false;

    const res = await fetch(
      `${supabaseUrl}/storage/v1/object/${encodeURIComponent(BUCKET_NAME)}`,
      {
        method: "DELETE",
        headers: {
          apikey: supabaseServiceKey,
          Authorization: `Bearer ${supabaseServiceKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ prefixes: [filePath] }),
      }
    );

    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      console.warn("Could not delete file from Supabase storage:", res.status, errText);
      return false;
    }
    return true;
  } catch (err) {
    console.error("Error deleting from Supabase storage:", err);
    return false;
  }
}
