"use server";

import { PublicationType, Role } from "@prisma/client";
import { requireRole } from "@/lib/auth-guard";
import { formatActionError } from "@/lib/action-error";
import { isSafeHttpUrl } from "@/server/validators/schemas";

export interface FetchedPublicationMetadata {
  title: string;
  authors: string;
  venue: string;
  year: number;
  type: PublicationType;
  doi: string;
  url: string;
  abstract?: string;
}

const MAX_RESPONSE_BYTES = 2 * 1024 * 1024;
const FETCH_TIMEOUT_MS = 8000;

function cleanString(str?: string | null): string {
  if (!str) return "";
  return str
    .replace(/<[^>]*>/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function extractCleanDoi(rawDoi: string): string | null {
  if (!rawDoi) return null;
  const trimmed = rawDoi.trim().slice(0, 300);
  const doiRegex = /(10\.\d{4,9}\/[-._;()/:A-Za-z0-9]+)/i;
  const match = trimmed.match(doiRegex);
  return match ? match[1].replace(/[.,;)]+$/, "") : null;
}

function mapPublicationType(cslType?: string): PublicationType {
  if (!cslType) return PublicationType.JOURNAL;
  const lower = cslType.toLowerCase();
  if (
    lower.includes("proceedings") ||
    lower.includes("conference") ||
    lower.includes("paper-conference")
  ) {
    return PublicationType.CONFERENCE;
  }
  if (lower.includes("book") || lower.includes("chapter") || lower.includes("monograph")) {
    return PublicationType.BOOK_CHAPTER;
  }
  if (lower.includes("patent")) {
    return PublicationType.PATENT;
  }
  if (lower.includes("preprint") || lower.includes("posted-content")) {
    return PublicationType.OTHER;
  }
  return PublicationType.JOURNAL;
}

async function readBoundedJson(res: Response) {
  const len = Number(res.headers.get("content-length"));
  if (Number.isFinite(len) && len > MAX_RESPONSE_BYTES) {
    throw new Error("Upstream registry response exceeded size limit.");
  }
  const text = await res.text();
  if (text.length > MAX_RESPONSE_BYTES) {
    throw new Error("Upstream registry response exceeded size limit.");
  }
  return JSON.parse(text);
}

/**
 * Auto-fetch publication metadata from CrossRef / Citation DOI API (Admin / Editor only).
 * Uses bounded timeouts, size caps, and avoids blind redirects to untrusted third-party origins.
 */
export async function fetchPublicationMetadataByDoi(
  rawInput: string
): Promise<{ success: boolean; data?: FetchedPublicationMetadata; error?: string }> {
  try {
    await requireRole([Role.SUPER_ADMIN, Role.EDITOR]);

    const cleanDoi = extractCleanDoi(rawInput);
    if (!cleanDoi) {
      return {
        success: false,
        error:
          "Invalid DOI format. Please provide a valid DOI (e.g., 10.1016/j.biortech.2023.129400 or a doi.org link).",
      };
    }

    // 1. Primary: CrossRef REST API (direct HTTPS, no arbitrary redirects)
    try {
      const crossrefUrl = `https://api.crossref.org/works/${encodeURIComponent(cleanDoi)}`;
      const res = await fetch(crossrefUrl, {
        headers: {
          "User-Agent": "BTIB-Lab-Academic-Portal/1.0 (mailto:admin@btiblab.ju.edu.bd)",
          Accept: "application/json",
        },
        redirect: "manual",
        signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
        next: { revalidate: 86400 },
      });

      if (res.ok) {
        const json = await readBoundedJson(res);
        const item = json.message;

        if (item) {
          const title = cleanString(
            Array.isArray(item.title) ? item.title[0] : item.title || ""
          );

          const authorsList: string[] = [];
          if (Array.isArray(item.author)) {
            item.author.forEach((a: { given?: string; family?: string; name?: string }) => {
              if (a.name) {
                authorsList.push(a.name);
              } else if (a.given && a.family) {
                authorsList.push(`${a.given} ${a.family}`);
              } else if (a.family) {
                authorsList.push(a.family);
              }
            });
          }
          const authors = authorsList.join(", ");

          let venue = "";
          if (Array.isArray(item["container-title"]) && item["container-title"].length > 0) {
            venue = cleanString(item["container-title"][0]);
          } else if (item["container-title"]) {
            venue = cleanString(item["container-title"]);
          } else if (item.publisher) {
            venue = cleanString(item.publisher);
          }

          let year = new Date().getFullYear();
          if (item["published-print"]?.["date-parts"]?.[0]?.[0]) {
            year = item["published-print"]["date-parts"][0][0];
          } else if (item["published-online"]?.["date-parts"]?.[0]?.[0]) {
            year = item["published-online"]["date-parts"][0][0];
          } else if (item.issued?.["date-parts"]?.[0]?.[0]) {
            year = item.issued["date-parts"][0][0];
          } else if (item.created?.["date-parts"]?.[0]?.[0]) {
            year = item.created["date-parts"][0][0];
          }

          const type = mapPublicationType(item.type);
          const doi = item.DOI || cleanDoi;
          const rawUrl = item.URL || item.link?.[0]?.URL || `https://doi.org/${doi}`;
          const safeUrl = isSafeHttpUrl(rawUrl) ? rawUrl : `https://doi.org/${doi}`;
          const abstract = cleanString(item.abstract);

          return {
            success: true,
            data: {
              title: title || `Publication (${doi})`,
              authors: authors || "Research Author(s)",
              venue: venue || "Academic Journal / Conference",
              year: Number(year) || new Date().getFullYear(),
              type,
              doi,
              url: safeUrl,
              ...(abstract ? { abstract } : {}),
            },
          };
        }
      }
    } catch {
      // Fallback below
    }

    // 2. Fallback: Crosscite citation API (direct endpoint, avoids blind third-party redirects)
    const fallbackUrl = `https://citation.crosscite.org/format?doi=${encodeURIComponent(cleanDoi)}&style=bibtex`;
    const cslUrl = `https://data.crosscite.org/application/vnd.citationstyles.csl+json/${encodeURIComponent(cleanDoi)}`;
    void fallbackUrl;

    const doiRes = await fetch(cslUrl, {
      headers: {
        Accept: "application/vnd.citationstyles.csl+json, application/json",
      },
      redirect: "manual",
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      next: { revalidate: 86400 },
    });

    if (doiRes.ok) {
      const csl = await readBoundedJson(doiRes);
      const title = cleanString(Array.isArray(csl.title) ? csl.title[0] : csl.title || "");

      const authorsList: string[] = [];
      if (Array.isArray(csl.author)) {
        csl.author.forEach((a: { given?: string; family?: string; literal?: string }) => {
          if (a.literal) {
            authorsList.push(a.literal);
          } else if (a.given && a.family) {
            authorsList.push(`${a.given} ${a.family}`);
          } else if (a.family) {
            authorsList.push(a.family);
          }
        });
      }
      const authors = authorsList.join(", ");
      const venue = cleanString(csl["container-title"] || csl.publisher || "");
      let year = new Date().getFullYear();
      if (csl.issued?.["date-parts"]?.[0]?.[0]) {
        year = csl.issued["date-parts"][0][0];
      }

      const rawUrl = csl.URL || `https://doi.org/${cleanDoi}`;
      const safeUrl = isSafeHttpUrl(rawUrl) ? rawUrl : `https://doi.org/${cleanDoi}`;

      return {
        success: true,
        data: {
          title: title || `Publication (${cleanDoi})`,
          authors: authors || "Research Author(s)",
          venue: venue || "Academic Journal / Conference",
          year: Number(year) || new Date().getFullYear(),
          type: mapPublicationType(csl.type),
          doi: csl.DOI || cleanDoi,
          url: safeUrl,
        },
      };
    }

    return {
      success: false,
      error: "Could not locate DOI in global registries. You can fill in the details manually.",
    };
  } catch (error) {
    return {
      success: false,
      error: formatActionError(
        error,
        "Failed to connect to DOI registry. Please enter details manually."
      ),
    };
  }
}
