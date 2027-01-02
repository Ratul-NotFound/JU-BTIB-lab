import { revalidateTag, revalidatePath } from "next/cache";
import { CACHE_TAGS, type CacheTag } from "@/lib/cache-tags";

export { CACHE_TAGS, type CacheTag };

/**
 * Cross-entity cache tag dependencies: mutating a key automatically invalidates
 * dependent cached queries that embed relations from that entity.
 */
const TAG_DEPENDENCIES: Record<string, CacheTag[]> = {
  [CACHE_TAGS.RESEARCH_AREAS]: [
    CACHE_TAGS.PROJECTS,
    CACHE_TAGS.PUBLICATIONS,
    CACHE_TAGS.TEAM,
  ],
  [CACHE_TAGS.PROJECTS]: [CACHE_TAGS.RESEARCH_AREAS, CACHE_TAGS.TEAM],
  [CACHE_TAGS.PUBLICATIONS]: [CACHE_TAGS.RESEARCH_AREAS, CACHE_TAGS.TEAM],
  [CACHE_TAGS.ACTIVITIES]: [CACHE_TAGS.GALLERY],
  [CACHE_TAGS.GALLERY]: [CACHE_TAGS.ACTIVITIES],
};

const TAG_TO_PRIMARY_PATHS: Record<string, string[]> = {
  [CACHE_TAGS.SETTINGS]: [
    "/",
    "/about",
    "/contact",
    "/admin/settings",
    "/admin/landing",
    "/sitemap.xml",
  ],
  [CACHE_TAGS.CONTENT_BLOCKS]: [
    "/",
    "/about",
    "/research",
    "/admin/settings",
    "/admin/landing",
  ],
  [CACHE_TAGS.TEAM]: [
    "/team",
    "/team/[slug]",
    "/about",
    "/register",
    "/admin/faculty",
    "/admin/team",
    "/faculty",
    "/sitemap.xml",
  ],
  [CACHE_TAGS.RESEARCH_AREAS]: [
    "/",
    "/research",
    "/research/[slug]",
    "/admin/research-areas",
    "/sitemap.xml",
  ],
  [CACHE_TAGS.PROJECTS]: [
    "/",
    "/projects",
    "/projects/[slug]",
    "/admin/projects",
    "/sitemap.xml",
  ],
  [CACHE_TAGS.PUBLICATIONS]: [
    "/",
    "/publications",
    "/admin/publications",
    "/sitemap.xml",
  ],
  [CACHE_TAGS.EQUIPMENT]: [
    "/equipment",
    "/portal/book",
    "/portal/history",
    "/admin/equipment",
    "/admin/bookings",
    "/sitemap.xml",
  ],
  [CACHE_TAGS.ACTIVITIES]: [
    "/activities",
    "/activities/[slug]",
    "/admin/activities",
    "/sitemap.xml",
  ],
  [CACHE_TAGS.GALLERY]: ["/", "/gallery", "/admin/gallery", "/sitemap.xml"],
  [CACHE_TAGS.BLOG]: ["/blog", "/blog/[slug]", "/admin/blog", "/sitemap.xml"],
  [CACHE_TAGS.NOTICES]: ["/portal/notices", "/portal", "/faculty", "/admin/notices"],
  [CACHE_TAGS.CONTACT]: ["/admin/inbox", "/admin"],
};

/**
 * Revalidates cache tags, cross-entity dependent tags, and all affected static/dynamic routes.
 * ONLY called in Server Actions / Server Components.
 */
export function invalidateCache(tag: CacheTag | string) {
  const tagsToInvalidate = new Set<string>([tag]);
  const deps = TAG_DEPENDENCIES[tag] || [];
  for (const dep of deps) {
    tagsToInvalidate.add(dep);
  }

  const pathsToRevalidate = new Set<string>();
  for (const t of tagsToInvalidate) {
    try {
      revalidateTag(t);
    } catch (err) {
      console.error(`revalidateTag error for ${t}:`, err);
    }

    const paths = TAG_TO_PRIMARY_PATHS[t] || ["/"];
    for (const p of paths) {
      pathsToRevalidate.add(p);
    }
  }

  for (const routePath of pathsToRevalidate) {
    try {
      if (routePath.includes("[")) {
        revalidatePath(routePath, "page");
      } else {
        revalidatePath(routePath);
      }
    } catch (err) {
      console.error(`revalidatePath error for ${routePath}:`, err);
    }
  }

  if (tagsToInvalidate.has(CACHE_TAGS.SETTINGS)) {
    try {
      revalidatePath("/", "layout");
    } catch (err) {
      console.error("revalidatePath layout error for SETTINGS:", err);
    }
  }
}
