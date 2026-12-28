import { db } from "@/lib/db";
import { ProjectStatus, Prisma } from "@prisma/client";
import { unstable_cache } from "next/cache";
import { cache } from "react";
import { CACHE_TAGS } from "@/lib/cache-tags";

function getCachedProjects(
  status?: ProjectStatus,
  areaSlug?: string,
  featuredOnly?: boolean
) {
  const cacheKey = [
    "projects-list",
    status ?? "any",
    areaSlug ?? "any",
    featuredOnly ? "featured" : "all",
  ];
  return unstable_cache(
    async () => {
      const where: Prisma.ProjectWhereInput = { published: true };

      if (status) {
        where.status = status;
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

      return await db.project.findMany({
        where,
        orderBy: [{ featured: "desc" }, { order: "asc" }, { startYear: "desc" }],
        take: 150,
        include: {
          areas: {
            include: {
              researchArea: {
                select: { id: true, slug: true, title: true, glyphKey: true },
              },
            },
          },
          teamMembers: {
            include: {
              teamMember: {
                select: { id: true, slug: true, name: true, title: true, photoUrl: true, category: true },
              },
            },
          },
        },
      });
    },
    cacheKey,
    {
      tags: [CACHE_TAGS.PROJECTS],
      revalidate: 3600,
    }
  )();
}

function getCachedAdminProjects(
  status?: ProjectStatus,
  areaSlug?: string,
  featuredOnly?: boolean
) {
  const cacheKey = [
    "admin-projects-list",
    status ?? "any",
    areaSlug ?? "any",
    featuredOnly ? "featured" : "all",
  ];
  return unstable_cache(
    async () => {
      const where: Prisma.ProjectWhereInput = {};

      if (status) {
        where.status = status;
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

      return await db.project.findMany({
        where,
        orderBy: [{ featured: "desc" }, { order: "asc" }, { startYear: "desc" }],
        take: 250,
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
    cacheKey,
    {
      tags: [CACHE_TAGS.PROJECTS],
      revalidate: 3600,
    }
  )();
}

export const getProjects = cache(async function getProjects(options?: {
  status?: ProjectStatus;
  areaSlug?: string;
  featuredOnly?: boolean;
  includeUnpublished?: boolean;
}) {
  try {
    if (options?.includeUnpublished) {
      return await getCachedAdminProjects(
        options?.status,
        options?.areaSlug,
        options?.featuredOnly
      );
    }

    return await getCachedProjects(
      options?.status,
      options?.areaSlug,
      options?.featuredOnly
    );
  } catch (error) {
    console.error("Error fetching projects:", error);
    return [];
  }
});

function getCachedProjectBySlug(slug: string) {
  const cacheKey = ["project-by-slug", slug];
  return unstable_cache(
    async () => {
      return await db.project.findFirst({
        where: { slug, published: true },
        include: {
          areas: {
            where: { researchArea: { published: true } },
            include: {
              researchArea: true,
            },
          },
          teamMembers: {
            where: { teamMember: { published: true } },
            include: {
              teamMember: true,
            },
          },
        },
      });
    },
    cacheKey,
    {
      tags: [CACHE_TAGS.PROJECTS],
      revalidate: 3600,
    }
  )();
}

export const getProjectBySlug = cache(async function getProjectBySlug(slug: string) {
  try {
    return await getCachedProjectBySlug(slug);
  } catch (error) {
    console.error(`Error fetching project by slug ${slug}:`, error);
    return null;
  }
});
