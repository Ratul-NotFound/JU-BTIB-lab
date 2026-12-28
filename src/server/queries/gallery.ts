import { db } from "@/lib/db";
import { unstable_cache } from "next/cache";
import { cache } from "react";
import { CACHE_TAGS } from "@/lib/cache-tags";

function getCachedGalleryAlbums() {
  return unstable_cache(
    async () => {
      return await db.galleryAlbum.findMany({
        where: { published: true },
        orderBy: { order: "asc" },
        include: {
          images: {
            orderBy: { order: "asc" },
          },
          activity: true,
        },
        take: 100,
      });
    },
    ["gallery-albums-list"],
    {
      tags: [CACHE_TAGS.GALLERY],
      revalidate: 3600,
    }
  )();
}

function getCachedAdminGalleryAlbums() {
  return unstable_cache(
    async () => {
      return await db.galleryAlbum.findMany({
        orderBy: { order: "asc" },
        include: {
          images: {
            orderBy: { order: "asc" },
          },
        },
        take: 200,
      });
    },
    ["admin-gallery-albums-list"],
    {
      tags: [CACHE_TAGS.GALLERY],
      revalidate: 3600,
    }
  )();
}

export const getGalleryAlbums = cache(async function getGalleryAlbums(includeUnpublished = false) {
  try {
    if (includeUnpublished) {
      return await getCachedAdminGalleryAlbums();
    }

    return await getCachedGalleryAlbums();
  } catch (error) {
    console.error("Error fetching gallery albums:", error);
    return [];
  }
});

function getCachedAlbumBySlug(slug: string) {
  const cacheKey = ["gallery-album-by-slug", slug];
  return unstable_cache(
    async () => {
      return await db.galleryAlbum.findFirst({
        where: { slug, published: true },
        include: {
          images: {
            orderBy: { order: "asc" },
          },
          activity: true,
        },
      });
    },
    cacheKey,
    {
      tags: [CACHE_TAGS.GALLERY],
      revalidate: 3600,
    }
  )();
}

export const getAlbumBySlug = cache(async function getAlbumBySlug(slug: string) {
  try {
    return await getCachedAlbumBySlug(slug);
  } catch (error) {
    console.error(`Error fetching album by slug ${slug}:`, error);
    return null;
  }
});
