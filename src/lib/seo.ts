import type { Metadata } from "next";

export function getBaseUrl(): string {
  const raw =
    process.env.NEXT_PUBLIC_APP_URL ||
    process.env.AUTH_URL ||
    "https://btiblab.ju.edu.bd";
  return raw.replace(/\/+$/, "");
}

function toAbsoluteUrl(pathOrUrl?: string | null): string | undefined {
  if (!pathOrUrl) return undefined;
  const trimmed = pathOrUrl.trim();
  if (!trimmed) return undefined;
  if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
    return trimmed;
  }
  const baseUrl = getBaseUrl();
  return `${baseUrl}${trimmed.startsWith("/") ? "" : "/"}${trimmed}`;
}

export function buildPageMetadata({
  title,
  description,
  path,
  image,
  type = "website",
  keywords,
  noIndex = false,
}: {
  title?: string;
  description: string;
  path: string;
  image?: string | null;
  type?: "website" | "article" | "profile";
  keywords?: string[];
  noIndex?: boolean;
}): Metadata {
  const canonicalPath = path === "/" ? "/" : path.startsWith("/") ? path : `/${path}`;
  const fullTitle = title
    ? `${title} | BTIB Lab — JU BGE, Jahangirnagar University`
    : "BTIB Lab (JU BGE) — Biotechnology Laboratory, Jahangirnagar University";
  const ogImage = image || "/opengraph-image";

  return {
    ...(title ? { title } : {}),
    description,
    ...(keywords && keywords.length > 0 ? { keywords } : {}),
    alternates: {
      canonical: canonicalPath,
      languages: {
        en: canonicalPath,
        "x-default": canonicalPath,
      },
    },
    openGraph: {
      type,
      locale: "en_US",
      siteName: "BTIB Lab — Jahangirnagar University",
      title: fullTitle,
      description,
      url: canonicalPath,
      images: [
        {
          url: ogImage,
          width: 1200,
          height: 630,
          alt: fullTitle,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: fullTitle,
      description,
      images: [ogImage],
    },
    ...(noIndex
      ? {
          robots: {
            index: false,
            follow: false,
          },
        }
      : {}),
  };
}

/**
 * Safely serializes structured data for embedding inside `<script type="application/ld+json">`
 * so embedded `</script>` sequences or line separators cannot break out into executable XSS.
 */
export function safeJsonLd(data: unknown): string {
  return JSON.stringify(data)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}

function extractSameAsUrls(socialLinks: unknown): string[] {
  if (!socialLinks || typeof socialLinks !== "object") return [];
  return Object.values(socialLinks as Record<string, unknown>)
    .filter((v): v is string => typeof v === "string" && v.trim().startsWith("http"))
    .map((v) => v.trim());
}

export function getOrganizationJsonLd(settings?: {
  labName?: string | null;
  labShortName?: string | null;
  departmentName?: string | null;
  institutionName?: string | null;
  address?: string | null;
  contactEmail?: string | null;
  labLogoUrl?: string | null;
  socialLinks?: unknown;
} | null) {
  const baseUrl = getBaseUrl();
  const sameAs = extractSameAsUrls(settings?.socialLinks);
  const logoUrl = toAbsoluteUrl(settings?.labLogoUrl) || `${baseUrl}/images/btib-logo.png`;

  return {
    "@context": "https://schema.org",
    "@type": ["ResearchOrganization", "EducationalOrganization"],
    "@id": `${baseUrl}/#organization`,
    name:
      settings?.labName ||
      "Bioresources Technology and Industrial Biotechnology Laboratory (BTIB Lab)",
    alternateName: [
      settings?.labShortName || "BTIB Lab",
      "BTIB Lab JU",
      "JU BTIB Lab",
      "JU BGE Lab",
      "BGE JU Biotechnology Laboratory",
      "JU Labs",
      "JU Research Lab",
      "JU Biotechnology Lab",
      "JU Genetic Engineering Lab",
      "Bioresource Lab JU",
      "Bioresources Technology Lab JU",
      "Biotechnology & Genetic Engineering Lab JU",
      "Jahangirnagar University Biotechnology Lab",
      "Jahangirnagar University Research Lab",
      "Savar Biotechnology Lab",
      "Bioresources Technology and Industrial Biotechnology Laboratory, JU",
      "জাহাঙ্গীরনগর বিশ্ববিদ্যালয় বায়োটেকনোলজি ল্যাব",
      "জাবি বিজিই ল্যাব",
    ],
    url: baseUrl,
    logo: logoUrl,
    image: logoUrl,
    foundingDate: "2012",
    areaServed: ["Bangladesh", "Dhaka", "Savar"],
    knowsAbout: [
      "Biotechnology",
      "Genetic Engineering",
      "Bioresource Technology",
      "Industrial Biotechnology",
      "JU Research",
      "JU BGE Research",
      "Microbial Biotechnology",
      "Bioprocess Engineering",
      "Microalgae Photobioreactor",
      "Liquid-Tree",
      "Enzyme Immobilization",
      "Biomaterials",
      "Computational Biology",
    ],
    ...(settings?.contactEmail ? { email: settings.contactEmail } : { email: "rahmanms@bgeju.edu.bd" }),
    founder: {
      "@type": "Person",
      name: "Prof. Mohammad Shahedur Rahman",
      jobTitle: "Principal Investigator & Professor",
    },
    address: {
      "@type": "PostalAddress",
      streetAddress:
        settings?.departmentName ||
        "Department of Biotechnology & Genetic Engineering (BGE), Jahangirnagar University",
      addressLocality: "Savar",
      addressRegion: "Dhaka",
      postalCode: "1342",
      addressCountry: "BD",
    },
    geo: {
      "@type": "GeoCoordinates",
      latitude: 23.8794,
      longitude: 90.272,
    },
    contactPoint: {
      "@type": "ContactPoint",
      contactType: "academic inquiries",
      email: settings?.contactEmail || "rahmanms@bgeju.edu.bd",
      availableLanguage: ["English", "Bengali"],
    },
    parentOrganization: {
      "@type": "EducationalOrganization",
      name:
        settings?.departmentName ||
        "Department of Biotechnology & Genetic Engineering (BGE), Jahangirnagar University",
      alternateName: ["JU BGE", "BGE JU", "Department of BGE, JU", "জাবি বিজিই"],
      url: "https://www.bgeju.edu.bd",
      parentOrganization: {
        "@type": "CollegeOrUniversity",
        name: settings?.institutionName || "Jahangirnagar University",
        alternateName: [
          "JU",
          "Jahangirnagar University Savar",
          "জাহাঙ্গীরনগর বিশ্ববিদ্যালয়",
          "জাবি",
        ],
        url: "https://juniv.edu",
        logo: `${baseUrl}/images/ju-logo.png`,
        sameAs: [
          "https://en.wikipedia.org/wiki/Jahangirnagar_University",
          "https://www.wikidata.org/wiki/Q1677949",
        ],
      },
    },
    ...(sameAs.length > 0 ? { sameAs } : {}),
  };
}

export function getWebSiteJsonLd() {
  const baseUrl = getBaseUrl();
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": `${baseUrl}/#website`,
    name: "BTIB Lab (JU BGE) — Jahangirnagar University",
    alternateName: [
      "BTIB Lab JU",
      "JU BGE Lab",
      "Jahangirnagar University Biotechnology Lab",
    ],
    url: baseUrl,
    inLanguage: ["en", "bn"],
    publisher: {
      "@id": `${baseUrl}/#organization`,
    },
  };
}

export function getFaqPageJsonLd(
  faqs: { question: string; answer: string }[]
) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((item) => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: item.answer,
      },
    })),
  };
}

export function getBreadcrumbJsonLd(items: { name: string; path: string }[]) {
  const baseUrl = getBaseUrl();
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, idx) => ({
      "@type": "ListItem",
      position: idx + 1,
      name: item.name,
      item: item.path === "/" ? baseUrl : `${baseUrl}${item.path.startsWith("/") ? "" : "/"}${item.path}`,
    })),
  };
}

export function getResearchProjectJsonLd(project: {
  title: string;
  summary: string;
  slug: string;
  coverImage?: string | null;
  status?: string | null;
  startYear?: number | null;
  endYear?: number | null;
  researchArea?: { title: string } | null;
}) {
  const baseUrl = getBaseUrl();
  const projectUrl = `${baseUrl}/projects/${project.slug}`;
  return {
    "@context": "https://schema.org",
    "@type": "ResearchProject",
    name: project.title,
    description: project.summary,
    url: projectUrl,
    ...(project.coverImage ? { image: toAbsoluteUrl(project.coverImage) } : {}),
    ...(project.startYear ? { foundingDate: `${project.startYear}-01-01` } : {}),
    ...(project.researchArea ? { knowsAbout: project.researchArea.title } : {}),
    parentOrganization: {
      "@id": `${baseUrl}/#organization`,
    },
  };
}

export function getEventJsonLd(activity: {
  title: string;
  description?: string | null;
  slug: string;
  date?: Date | null;
  location?: string | null;
  coverImage?: string | null;
  category?: string | null;
}) {
  const baseUrl = getBaseUrl();
  const eventUrl = `${baseUrl}/activities/${activity.slug}`;
  return {
    "@context": "https://schema.org",
    "@type": "Event",
    name: activity.title,
    ...(activity.description ? { description: activity.description } : {}),
    url: eventUrl,
    ...(activity.date ? { startDate: new Date(activity.date).toISOString() } : {}),
    ...(activity.coverImage ? { image: toAbsoluteUrl(activity.coverImage) } : {}),
    eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
    location: {
      "@type": "Place",
      name: activity.location || "BTIB Lab, Jahangirnagar University",
      address: {
        "@type": "PostalAddress",
        addressLocality: "Savar",
        addressRegion: "Dhaka",
        addressCountry: "BD",
      },
    },
    organizer: {
      "@id": `${baseUrl}/#organization`,
    },
  };
}

export function getCollectionPageJsonLd({
  name,
  description,
  path,
  items,
}: {
  name: string;
  description: string;
  path: string;
  items: { name: string; path?: string }[];
}) {
  const baseUrl = getBaseUrl();
  const pageUrl = `${baseUrl}${path.startsWith("/") ? "" : "/"}${path}`;
  return {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name,
    description,
    url: pageUrl,
    mainEntity: {
      "@type": "ItemList",
      numberOfItems: items.length,
      itemListElement: items.map((item, idx) => ({
        "@type": "ListItem",
        position: idx + 1,
        name: item.name,
        ...(item.path ? { url: `${baseUrl}${item.path.startsWith("/") ? "" : "/"}${item.path}` } : {}),
      })),
    },
  };
}

export function getScholarlyArticleJsonLd(pub: {
  title: string;
  authors: string[];
  venue: string;
  year: number;
  doi?: string | null;
  url?: string | null;
  abstract?: string | null;
}) {
  return {
    "@context": "https://schema.org",
    "@type": "ScholarlyArticle",
    headline: pub.title,
    name: pub.title,
    inLanguage: "en",
    author: pub.authors.map((name) => ({
      "@type": "Person",
      name,
    })),
    datePublished: `${pub.year}-01-01`,
    isPartOf: {
      "@type": "Periodical",
      name: pub.venue,
    },
    publisher: {
      "@type": "Organization",
      name: pub.venue,
    },
    ...(pub.doi && {
      identifier: `https://doi.org/${pub.doi}`,
      sameAs: `https://doi.org/${pub.doi}`,
    }),
    ...(pub.url && { url: pub.url }),
    ...(pub.abstract && { description: pub.abstract }),
  };
}

export function getPersonJsonLd(member: {
  name: string;
  slug?: string | null;
  title?: string | null;
  email?: string | null;
  bio?: string | null;
  photoUrl?: string | null;
  researchInterests?: string | null;
  googleScholar?: string | null;
  orcid?: string | null;
  researchGate?: string | null;
  linkedin?: string | null;
  website?: string | null;
}) {
  const baseUrl = getBaseUrl();
  const sameAs = [
    member.googleScholar,
    member.orcid ? (member.orcid.startsWith("http") ? member.orcid : `https://orcid.org/${member.orcid}`) : null,
    member.researchGate,
    member.linkedin,
    member.website,
  ].filter((v): v is string => typeof v === "string" && v.trim().startsWith("http"));

  const knowsAbout = member.researchInterests
    ? member.researchInterests
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean)
    : undefined;

  return {
    "@context": "https://schema.org",
    "@type": "Person",
    name: member.name,
    jobTitle: member.title || "Researcher",
    ...(member.slug ? { url: `${baseUrl}/team/${member.slug}` } : {}),
    ...(member.photoUrl ? { image: toAbsoluteUrl(member.photoUrl) } : {}),
    worksFor: {
      "@type": "EducationalOrganization",
      name: "Bioresources Technology and Industrial Biotechnology Laboratory, Jahangirnagar University",
    },
    affiliation: {
      "@type": "CollegeOrUniversity",
      name: "Jahangirnagar University",
    },
    ...(member.email && { email: member.email }),
    ...(member.bio && { description: member.bio }),
    ...(knowsAbout && knowsAbout.length > 0 ? { knowsAbout } : {}),
    ...(sameAs.length > 0 ? { sameAs } : {}),
  };
}

export function getBlogPostingJsonLd(post: {
  title: string;
  excerpt: string;
  slug: string;
  publishedAt?: Date | null;
  updatedAt?: Date | null;
  authorName: string;
  coverImage?: string | null;
  category?: string | null;
  tags?: string[];
}) {
  const baseUrl = getBaseUrl();
  const articleUrl = `${baseUrl}/blog/${post.slug}`;
  const imageUrl =
    toAbsoluteUrl(post.coverImage) || `${baseUrl}/images/btib-logo.png`;

  return {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: post.title,
    description: post.excerpt,
    url: articleUrl,
    image: imageUrl,
    inLanguage: "en",
    ...(post.category ? { articleSection: post.category } : {}),
    ...(post.tags && post.tags.length > 0 ? { keywords: post.tags.join(", ") } : {}),
    mainEntityOfPage: {
      "@type": "WebPage",
      "@id": articleUrl,
    },
    author: {
      "@type": "Person",
      name: post.authorName,
    },
    datePublished: post.publishedAt
      ? new Date(post.publishedAt).toISOString()
      : new Date().toISOString(),
    ...(post.updatedAt ? { dateModified: new Date(post.updatedAt).toISOString() } : {}),
    publisher: {
      "@type": "Organization",
      name: "BTIB Lab",
      logo: {
        "@type": "ImageObject",
        url: `${baseUrl}/images/btib-logo.png`,
      },
    },
  };
}
