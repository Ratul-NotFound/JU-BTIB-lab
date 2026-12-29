import * as React from "react";
import type { Metadata } from "next";
import {
  getSiteSettings,
  getLandingPillarsSection,
  getHomepageSections,
} from "@/server/queries/settings";
import { getResearchAreas } from "@/server/queries/research-areas";
import { getPublicationsCount } from "@/server/queries/publications";
import { getProjects } from "@/server/queries/projects";
import { getGalleryAlbums } from "@/server/queries/gallery";
import { FullscreenHero } from "@/components/site/fullscreen-hero";
import { LabIntroSection } from "@/components/site/lab-intro-section";
import { ResearchPillars } from "@/components/site/research-pillars";
import { FeaturedProjectsSection } from "@/components/site/featured-projects-section";
import { ShortGallerySection } from "@/components/site/short-gallery-section";
import {
  buildPageMetadata,
  getOrganizationJsonLd,
  getWebSiteJsonLd,
  safeJsonLd,
} from "@/lib/seo";

export const metadata: Metadata = buildPageMetadata({
  description:
    "Bioresources Technology & Industrial Biotechnology Laboratory (BTIB Lab), Dept. of Biotechnology & Genetic Engineering (JU BGE), Jahangirnagar University — microbial biotech, fermentation kinetics & 250L Liquid-Tree photobioreactor.",
  path: "/",
  keywords: [
    "JU",
    "JU BGE",
    "BGE JU",
    "JU BTIB",
    "BTIB Lab Jahangirnagar University",
    "Bioresources Technology and Industrial Biotechnology Laboratory",
    "Liquid Tree Jahangirnagar University",
    "biotechnology lab Jahangirnagar University",
    "microbial biotechnology Bangladesh",
  ],
});

export const revalidate = 60;

export default async function HomePage() {
  const [
    settings,
    researchAreas,
    totalPublications,
    featuredProjects,
    galleryAlbums,
    pillarsData,
    homepageSections,
  ] = await Promise.all([
    getSiteSettings(),
    getResearchAreas(),
    getPublicationsCount(),
    getProjects({ featuredOnly: true }),
    getGalleryAlbums(),
    getLandingPillarsSection(),
    getHomepageSections(),
  ]);

  const organizationJsonLd = getOrganizationJsonLd(settings);
  const webSiteJsonLd = getWebSiteJsonLd();

  return (
    <div className="w-full flex flex-col">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: safeJsonLd([organizationJsonLd, webSiteJsonLd]),
        }}
      />
      {/* Hero: Clean fullscreen with full name of the lab in the middle */}
      <FullscreenHero
        heroHeading={settings?.heroHeading}
        heroSubheading={settings?.heroSubheading}
        totalDivisions={researchAreas.length || 8}
        totalPublications={totalPublications}
        heroBgImage={settings?.heroBgImage}
        heroBgImageAlt={settings?.heroBgImageAlt}
        bannerImages={settings?.bannerImages}
        labLogoUrl={settings?.labLogoUrl}
        labLogoWhiteUrl={settings?.labLogoWhiteUrl}
        universityLogoUrl={settings?.universityLogoUrl}
        universityLogoWhiteUrl={settings?.universityLogoWhiteUrl}
      />

      {/* Section 1: Short About, Motto, Mission, Target & Motive */}
      <LabIntroSection data={pillarsData} />

      {/* Section 2: Research Areas & Works */}
      <ResearchPillars
        areas={researchAreas.slice(0, 4)}
        sectionTitle={homepageSections.disciplinesTitle}
        sectionSubtitle={homepageSections.disciplinesSubtitle}
        actionText={homepageSections.disciplinesLinkText}
        actionLink={homepageSections.disciplinesLinkHref}
      />

      {/* Section 3: Flagship Research Projects */}
      <FeaturedProjectsSection
        projects={featuredProjects.slice(0, 3)}
        sectionTitle={homepageSections.projectsTitle}
        sectionSubtitle={homepageSections.projectsSubtitle}
        actionText={homepageSections.projectsLinkText}
        actionLink={homepageSections.projectsLinkHref}
      />

      {/* Section 4: Short Authentic Gallery */}
      <ShortGallerySection
        albums={galleryAlbums}
        sectionTitle={homepageSections.galleryTitle}
        sectionSubtitle={homepageSections.gallerySubtitle}
        actionText={homepageSections.galleryLinkText}
        actionLink={homepageSections.galleryLinkHref}
        customPreviews={homepageSections.galleryCards}
      />
    </div>
  );
}

