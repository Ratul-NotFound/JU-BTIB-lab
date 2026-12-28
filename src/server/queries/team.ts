import { db } from "@/lib/db";
import { MemberCategory, Prisma } from "@prisma/client";
import { unstable_cache } from "next/cache";
import { cache } from "react";
import { CACHE_TAGS } from "@/lib/cache-tags";

function getCachedTeamMembers(category?: MemberCategory) {
  const cacheKey = ["team-members-list", category ?? "all"];
  return unstable_cache(
    async () => {
      const where: Prisma.TeamMemberWhereInput = { published: true };
      if (category) {
        where.category = category;
      }

      // Slim nested projections avoid over-fetching multi-KB bodyHtml/abstract/bibtex blobs on list pages
      return await db.teamMember.findMany({
        where,
        orderBy: [{ order: "asc" }, { joinYear: "asc" }],
        take: 250,
        include: {
          projects: {
            where: { project: { published: true } },
            include: {
              project: {
                select: {
                  id: true,
                  slug: true,
                  title: true,
                  status: true,
                  startYear: true,
                  endYear: true,
                  areas: {
                    include: {
                      researchArea: {
                        select: { id: true, slug: true, title: true },
                      },
                    },
                  },
                },
              },
            },
          },
          publications: {
            where: { publication: { published: true } },
            include: {
              publication: {
                select: {
                  id: true,
                  title: true,
                  venue: true,
                  year: true,
                  type: true,
                  doi: true,
                  areas: {
                    include: {
                      researchArea: {
                        select: { id: true, slug: true, title: true },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      });
    },
    cacheKey,
    {
      tags: [CACHE_TAGS.TEAM],
      revalidate: 3600,
    }
  )();
}

function getCachedAdminTeamMembers(category?: MemberCategory) {
  const cacheKey = ["admin-team-members-list", category ?? "all"];
  return unstable_cache(
    async () => {
      const where: Prisma.TeamMemberWhereInput = {};
      if (category) {
        where.category = category;
      }
      return await db.teamMember.findMany({
        where,
        orderBy: [{ order: "asc" }, { joinYear: "asc" }],
        take: 300,
        include: {
          projects: {
            include: {
              project: {
                select: { id: true, slug: true, title: true },
              },
            },
          },
          publications: {
            include: {
              publication: {
                select: { id: true, title: true, year: true },
              },
            },
          },
        },
      });
    },
    cacheKey,
    {
      tags: [CACHE_TAGS.TEAM],
      revalidate: 3600,
    }
  )();
}

export const getTeamMembers = cache(async function getTeamMembers(options?: {
  category?: MemberCategory;
  includeUnpublished?: boolean;
}) {
  try {
    if (options?.includeUnpublished) {
      return await getCachedAdminTeamMembers(options?.category);
    }

    return await getCachedTeamMembers(options?.category);
  } catch (error) {
    console.error("Error fetching team members:", error);
    return [];
  }
});

function getCachedTeamMemberBySlug(slug: string) {
  const cacheKey = ["team-member-by-slug", slug];
  return unstable_cache(
    async () => {
      return await db.teamMember.findFirst({
        where: { slug, published: true },
        include: {
          projects: {
            where: { project: { published: true } },
            include: {
              project: {
                include: {
                  areas: {
                    where: { researchArea: { published: true } },
                    include: {
                      researchArea: {
                        select: { id: true, slug: true, title: true },
                      },
                    },
                  },
                },
              },
            },
          },
          publications: {
            where: { publication: { published: true } },
            include: {
              publication: {
                include: {
                  areas: {
                    where: { researchArea: { published: true } },
                    include: {
                      researchArea: {
                        select: { id: true, slug: true, title: true },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      });
    },
    cacheKey,
    {
      tags: [CACHE_TAGS.TEAM],
      revalidate: 3600,
    }
  )();
}

export const getTeamMemberBySlug = cache(async function getTeamMemberBySlug(slug: string) {
  try {
    return await getCachedTeamMemberBySlug(slug);
  } catch (error) {
    console.error(`Error fetching team member by slug ${slug}:`, error);
    return null;
  }
});
