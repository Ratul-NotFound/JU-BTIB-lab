import { Role } from "@prisma/client";

export interface HeroSlideItem {
  id: string;
  src: string;
  alt: string;
}

export const DEFAULT_HERO_SLIDES: HeroSlideItem[] = [
  {
    id: "default-slide-1",
    src: "/images/hero-lab.jpg",
    alt: "Bioresources Technology and Industrial Biotechnology Laboratory Analytical Station",
  },
  {
    id: "default-slide-2",
    src: "/images/liquid-tree.jpg",
    alt: "250L Urban Liquid-Tree Photobioreactor Column at Jahangirnagar University",
  },
  {
    id: "default-slide-3",
    src: "/images/facilities/cleanroom-pilot.jpg",
    alt: "Cleanroom Pilot Fermentation Facility with Bioreactor Trains",
  },
  {
    id: "default-slide-4",
    src: "/images/fermentation.jpg",
    alt: "Automated Stirred-Tank Fermenters with Digital Bioprocess Controls",
  },
  {
    id: "default-slide-5",
    src: "/images/bioplastics.jpg",
    alt: "Biodegradable Composite Biomaterial Matrices & Biopolymer Packaging",
  },
];

export interface SiteSettingsRecord {
  id: string;
  labName: string;
  labShortName: string;
  departmentName: string;
  institutionName: string;
  address: string;
  contactEmail: string;
  tagline: string;
  heroHeading: string;
  heroSubheading: string;
  heroBgImage?: string | null;
  heroBgImageAlt?: string | null;
  aboutHeroImage?: string | null;
  liquidTreeImage?: string | null;
  heritageCampusImage?: string | null;
  labIntroImage?: string | null;
  labLogoUrl?: string | null;
  labLogoWhiteUrl?: string | null;
  universityLogoUrl?: string | null;
  universityLogoWhiteUrl?: string | null;
  bannerImages?: unknown;
  socialLinks?: unknown;
  defaultSeo?: unknown;
}

export interface ContentBlockRecord {
  id: string;
  key: string;
  title: string;
  content: unknown;
}

export type EditorPageId = "home" | "about" | "research" | "leadership";

export interface PageDestinationOption {
  label: string;
  href: string;
}

export const SITE_PAGE_DESTINATIONS: PageDestinationOption[] = [
  { label: "Home Page", href: "/" },
  { label: "About the Lab", href: "/about" },
  { label: "Research Scope", href: "/research" },
  { label: "All Projects", href: "/projects" },
  { label: "Liquid-Tree Project", href: "/projects/liquid-tree-photobioreactor" },
  { label: "Publications", href: "/publications" },
  { label: "Team & Researchers", href: "/team" },
  { label: "Equipment & Instruments", href: "/equipment" },
  { label: "Photo Gallery", href: "/gallery" },
  { label: "Contact & Join Lab", href: "/contact" },
];

export function canEditSiteSettings(role: Role | string): boolean {
  return role === Role.SUPER_ADMIN || role === "SUPER_ADMIN";
}

export function getBlockText(blocks: ContentBlockRecord[], key: string, fallback = ""): string {
  const found = blocks.find((b) => b.key === key);
  if (
    found &&
    typeof found.content === "object" &&
    found.content !== null &&
    "text" in found.content
  ) {
    const val = (found.content as { text?: unknown }).text;
    return typeof val === "string" ? val : fallback;
  }
  return fallback;
}

export function parseHeroSlides(settings: SiteSettingsRecord | null): HeroSlideItem[] {
  if (Array.isArray(settings?.bannerImages) && settings.bannerImages.length > 0) {
    const valid = (settings.bannerImages as { src?: string; alt?: string }[])
      .filter((item) => item && typeof item.src === "string" && item.src.trim() !== "")
      .map((item, idx) => ({
        id: `slide-${idx}-${Date.now()}`,
        src: item.src!.trim(),
        alt: item.alt ? item.alt.trim() : "",
      }));
    if (valid.length > 0) return valid;
  }
  return DEFAULT_HERO_SLIDES;
}
