import { MetadataRoute } from "next";
import { db } from "@/lib/db";
import { getBaseUrl } from "@/lib/seo";

function maxDate(dates: (Date | null | undefined)[]): Date | undefined {
  const valid = dates.filter((d): d is Date => d instanceof Date);
  if (valid.length === 0) return undefined;
  return new Date(Math.max(...valid.map((d) => d.getTime())));
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = getBaseUrl();

  const fallbackStatic: MetadataRoute.Sitemap = [
    "",
    "/about",
    "/research",
    "/projects",
    "/publications",
    "/team",
    "/equipment",
    "/activities",
    "/gallery",
    "/blog",
    "/contact",
  ].map((route) => ({
    url: `${baseUrl}${route}`,
    changeFrequency: "weekly",
    priority: route === "" ? 1.0 : 0.8,
  }));

  try {
    const [
      settings,
      areas,
      projects,
      team,
      posts,
      activities,
      latestPub,
      latestEquip,
      latestAlbum,
    ] = await Promise.all([
      db.siteSetting.findUnique({
        where: { id: "singleton" },
        select: { updatedAt: true },
      }),
      db.researchArea.findMany({
        where: { published: true },
        select: { slug: true, updatedAt: true },
      }),
      db.project.findMany({
        where: { published: true },
        select: { slug: true, updatedAt: true },
      }),
      db.teamMember.findMany({
        where: { published: true },
        select: { slug: true, updatedAt: true },
      }),
      db.blogPost.findMany({
        where: { status: "PUBLISHED" },
        select: { slug: true, updatedAt: true },
      }),
      db.activity.findMany({
        where: { published: true },
        select: { slug: true, updatedAt: true },
      }),
      db.publication.findFirst({
        where: { published: true },
        orderBy: { updatedAt: "desc" },
        select: { updatedAt: true },
      }),
      db.equipment.findFirst({
        orderBy: { updatedAt: "desc" },
        select: { updatedAt: true },
      }),
      db.galleryAlbum.findFirst({
        where: { published: true },
        orderBy: { updatedAt: "desc" },
        select: { updatedAt: true },
      }),
    ]);

    const areasMod = maxDate(areas.map((a) => a.updatedAt));
    const projectsMod = maxDate(projects.map((p) => p.updatedAt));
    const teamMod = maxDate(team.map((t) => t.updatedAt));
    const postsMod = maxDate(posts.map((p) => p.updatedAt));
    const activitiesMod = maxDate(activities.map((a) => a.updatedAt));
    const siteMod = maxDate([settings?.updatedAt, projectsMod, postsMod]);

    const staticRoutes: MetadataRoute.Sitemap = [
      { url: `${baseUrl}`, lastModified: siteMod, changeFrequency: "weekly", priority: 1.0 },
      { url: `${baseUrl}/about`, lastModified: settings?.updatedAt, changeFrequency: "monthly", priority: 0.8 },
      { url: `${baseUrl}/research`, lastModified: areasMod, changeFrequency: "monthly", priority: 0.8 },
      { url: `${baseUrl}/projects`, lastModified: projectsMod, changeFrequency: "weekly", priority: 0.9 },
      { url: `${baseUrl}/publications`, lastModified: latestPub?.updatedAt, changeFrequency: "weekly", priority: 0.9 },
      { url: `${baseUrl}/team`, lastModified: teamMod, changeFrequency: "monthly", priority: 0.8 },
      { url: `${baseUrl}/equipment`, lastModified: latestEquip?.updatedAt, changeFrequency: "monthly", priority: 0.7 },
      { url: `${baseUrl}/activities`, lastModified: activitiesMod, changeFrequency: "weekly", priority: 0.8 },
      { url: `${baseUrl}/gallery`, lastModified: latestAlbum?.updatedAt, changeFrequency: "monthly", priority: 0.7 },
      { url: `${baseUrl}/blog`, lastModified: postsMod, changeFrequency: "weekly", priority: 0.8 },
      { url: `${baseUrl}/contact`, lastModified: settings?.updatedAt, changeFrequency: "yearly", priority: 0.7 },
    ];

    const dynamicRoutes: MetadataRoute.Sitemap = [
      ...areas.map((a) => ({
        url: `${baseUrl}/research/${a.slug}`,
        lastModified: a.updatedAt,
        changeFrequency: "monthly" as const,
        priority: 0.7,
      })),
      ...projects.map((p) => ({
        url: `${baseUrl}/projects/${p.slug}`,
        lastModified: p.updatedAt,
        changeFrequency: "monthly" as const,
        priority: 0.7,
      })),
      ...team.map((t) => ({
        url: `${baseUrl}/team/${t.slug}`,
        lastModified: t.updatedAt,
        changeFrequency: "monthly" as const,
        priority: 0.6,
      })),
      ...posts.map((post) => ({
        url: `${baseUrl}/blog/${post.slug}`,
        lastModified: post.updatedAt,
        changeFrequency: "weekly" as const,
        priority: 0.7,
      })),
      ...activities.map((act) => ({
        url: `${baseUrl}/activities/${act.slug}`,
        lastModified: act.updatedAt,
        changeFrequency: "monthly" as const,
        priority: 0.6,
      })),
    ];

    return [...staticRoutes, ...dynamicRoutes];
  } catch {
    return fallbackStatic;
  }
}
