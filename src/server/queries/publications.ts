import { db } from "@/lib/db";
import { PublicationType, Prisma } from "@prisma/client";
import { unstable_cache } from "next/cache";
import { cache } from "react";
import { CACHE_TAGS } from "@/lib/cache-tags";

function getCachedPublicationsCount() {
  return unstable_cache(
    async () => {
      return await db.publication.count({
        where: { published: true },
      });
    },
    ["publications-count"],
    {
      tags: [CACHE_TAGS.PUBLICATIONS],
      revalidate: 3600,
    }
  )();
}

export const getPublicationsCount = cache(async function getPublicationsCount() {
  try {
    return await getCachedPublicationsCount();
  } catch (error) {
    console.error("Error fetching publications count:", error);
    return 0;
  }
});

function getCachedPublications(
  year?: number,
  type?: PublicationType,
  areaSlug?: string,
  featuredOnly?: boolean
) {
  const cacheKey = [
    "publications-list",
    year?.toString() ?? "any",
    type ?? "any",
    areaSlug ?? "any",
    featuredOnly ? "featured" : "all",
  ];
  return unstable_cache(
    async () => {
      const where: Prisma.PublicationWhereInput = { published: true };

      if (year) {
        where.year = year;
      }

      if (type) {
        where.type = type;
      }

      if (featuredOnly) {
        where.featured = true;
      }

      if (areaSlug) {
        where.areas = {
          some: {
            researchArea: {
              slug: areaSlug,
            },
          },
        };
      }

      return await db.publication.findMany({
        where,
        orderBy: [{ year: "desc" }, { createdAt: "desc" }],
        take: 300,
        include: {
          areas: {
            include: {
              researchArea: {
                select: { id: true, slug: true, title: true },
              },
            },
          },
          teamMembers: {
            include: {
              teamMember: {
                select: { id: true, slug: true, name: true },
              },
            },
          },
        },
      });
    },
    cacheKey,
    {
      tags: [CACHE_TAGS.PUBLICATIONS],
      revalidate: 3600,
    }
  )();
}

function getCachedAdminPublications() {
  return unstable_cache(
    async () => {
      return await db.publication.findMany({
        orderBy: [{ year: "desc" }, { createdAt: "desc" }],
        take: 400,
        include: {
          areas: {
            include: {
              researchArea: true,
            },
          },
          teamMembers: {
            include: {
              teamMember: true,
            },
          },
        },
      });
    },
    ["admin-publications-list"],
    {
      tags: [CACHE_TAGS.PUBLICATIONS],
      revalidate: 3600,
    }
  )();
}

export const getPublications = cache(async function getPublications(options?: {
  year?: number;
  type?: PublicationType;
  areaSlug?: string;
  featuredOnly?: boolean;
  search?: string;
  includeUnpublished?: boolean;
}) {
  try {
    if (
      options?.includeUnpublished &&
      !options?.search &&
      !options?.year &&
      !options?.type &&
      !options?.areaSlug &&
      !options?.featuredOnly
    ) {
      return await getCachedAdminPublications();
    }

    if (options?.includeUnpublished || options?.search) {
      const where: Prisma.PublicationWhereInput = {};

      if (!options?.includeUnpublished) {
        where.published = true;
      }

      if (options?.year) {
        where.year = options.year;
      }

      if (options?.type) {
        where.type = options.type;
      }

      if (options?.featuredOnly) {
        where.featured = true;
      }

      if (options?.areaSlug) {
        where.areas = {
          some: {
            researchArea: {
              slug: options.areaSlug,
            },
          },
        };
      }

      if (options?.search) {
        where.OR = [
          { title: { contains: options.search, mode: "insensitive" } },
          { venue: { contains: options.search, mode: "insensitive" } },
          { abstract: { contains: options.search, mode: "insensitive" } },
        ];
      }

      return await db.publication.findMany({
        where,
        orderBy: [{ year: "desc" }, { createdAt: "desc" }],
        take: 300,
        include: {
          areas: {
            include: {
              researchArea: true,
            },
          },
          teamMembers: {
            include: {
              teamMember: true,
            },
          },
        },
      });
    }

    return await getCachedPublications(
      options?.year,
      options?.type,
      options?.areaSlug,
      options?.featuredOnly
    );
  } catch (error) {
    console.error("Error fetching publications:", error);
    return [];
  }
});

function getCachedPublicationsTimeline() {
  return unstable_cache(
    async () => {
      const grouped = await db.publication.groupBy({
        by: ["year"],
        where: { published: true },
        _count: { year: true },
        orderBy: { year: "asc" },
      });

      return grouped.map((g) => ({
        year: g.year,
        count: g._count.year,
      }));
    },
    ["publications-timeline"],
    {
      tags: [CACHE_TAGS.PUBLICATIONS],
      revalidate: 3600,
    }
  )();
}

export const getPublicationsTimeline = cache(async function getPublicationsTimeline() {
  try {
    return await getCachedPublicationsTimeline();
  } catch (error) {
    console.error("Error computing publications timeline:", error);
    return [];
  }
});
