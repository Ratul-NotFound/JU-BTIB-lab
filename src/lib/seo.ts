export function getBaseUrl(): string {
  const raw =
    process.env.NEXT_PUBLIC_APP_URL ||
    process.env.AUTH_URL ||
    "https://btiblab.ju.edu.bd";
  return raw.replace(/\/+$/, "");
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

export function getOrganizationJsonLd() {
  const baseUrl = getBaseUrl();
  return {
    "@context": "https://schema.org",
    "@type": "EducationalOrganization",
    name: "Bioresources Technology and Industrial Biotechnology Laboratory (BTIB Lab)",
    alternateName: "BTIB Lab",
    url: baseUrl,
    logo: `${baseUrl}/images/btib-logo.png`,
    image: `${baseUrl}/images/btib-logo.png`,
    address: {
      "@type": "PostalAddress",
      streetAddress:
        "Department of Biotechnology & Genetic Engineering, Jahangirnagar University",
      addressLocality: "Savar",
      addressRegion: "Dhaka",
      postalCode: "1342",
      addressCountry: "BD",
    },
    parentOrganization: {
      "@type": "CollegeOrUniversity",
      name: "Jahangirnagar University",
      url: "https://juniv.edu",
      logo: `${baseUrl}/images/ju-logo.png`,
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
    author: pub.authors.map((name) => ({
      "@type": "Person",
      name,
    })),
    datePublished: `${pub.year}-01-01`,
    publisher: {
      "@type": "Organization",
      name: pub.venue,
    },
    ...(pub.doi && { identifier: `https://doi.org/${pub.doi}` }),
    ...(pub.url && { url: pub.url }),
    ...(pub.abstract && { description: pub.abstract }),
  };
}

export function getPersonJsonLd(member: {
  name: string;
  title?: string | null;
  email?: string | null;
  bio?: string | null;
}) {
  return {
    "@context": "https://schema.org",
    "@type": "Person",
    name: member.name,
    jobTitle: member.title || "Researcher",
    worksFor: {
      "@type": "EducationalOrganization",
      name: "Bioresources Technology and Industrial Biotechnology Laboratory, Jahangirnagar University",
    },
    ...(member.email && { email: member.email }),
    ...(member.bio && { description: member.bio }),
  };
}

export function getBlogPostingJsonLd(post: {
  title: string;
  excerpt: string;
  slug: string;
  publishedAt?: Date | null;
  authorName: string;
  coverImage?: string | null;
}) {
  const baseUrl = getBaseUrl();
  const articleUrl = `${baseUrl}/blog/${post.slug}`;
  const imageUrl = post.coverImage
    ? post.coverImage.startsWith("http")
      ? post.coverImage
      : `${baseUrl}${post.coverImage.startsWith("/") ? "" : "/"}${post.coverImage}`
    : `${baseUrl}/images/btib-logo.png`;

  return {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: post.title,
    description: post.excerpt,
    url: articleUrl,
    image: imageUrl,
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
