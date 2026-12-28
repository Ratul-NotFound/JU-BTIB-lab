import sanitizeHtml from "sanitize-html";

// Prevent UI-redressing overlay classes from being injected via rich-text HTML
const DISALLOWED_CLASS_PATTERN = /^(fixed|absolute|sticky|inset-|z-|top-|bottom-|left-|right-)/;

function filterSafeClasses(classAttr?: string): string | undefined {
  if (!classAttr) return undefined;
  const safe = classAttr
    .split(/\s+/)
    .filter((token) => token && !DISALLOWED_CLASS_PATTERN.test(token))
    .join(" ");
  return safe || undefined;
}

/**
 * Robust, XSS-proof HTML sanitizer for user and administrative rich-text fields.
 * Strips script tags, unsafe protocols (javascript:, data:), event handlers (onload, onerror),
 * and UI-redressing overlay classes while preserving academic and editorial formatting.
 */
export function sanitizeRichHtml(rawHtml?: string | null): string {
  if (!rawHtml || typeof rawHtml !== "string") {
    return "";
  }

  return sanitizeHtml(rawHtml, {
    allowedTags: sanitizeHtml.defaults.allowedTags.concat([
      "h1",
      "h2",
      "h3",
      "h4",
      "h5",
      "h6",
      "img",
      "figure",
      "figcaption",
      "table",
      "tbody",
      "thead",
      "tr",
      "td",
      "th",
      "code",
      "pre",
      "hr",
      "br",
      "span",
      "div",
      "mark",
      "sub",
      "sup",
    ]),
    allowedAttributes: {
      ...sanitizeHtml.defaults.allowedAttributes,
      img: ["src", "alt", "title", "width", "height", "class", "loading"],
      a: ["href", "target", "rel", "class", "title"],
      span: ["class"],
      div: ["class"],
      code: ["class"],
      pre: ["class"],
      table: ["class"],
      th: ["class", "colspan", "rowspan", "scope"],
      td: ["class", "colspan", "rowspan"],
    },
    allowedSchemes: ["http", "https", "mailto", "tel"],
    allowedSchemesByTag: {
      img: ["http", "https"],
    },
    transformTags: {
      a: (tagName, attribs) => {
        const next: sanitizeHtml.Attributes = { ...attribs };
        const safeClass = filterSafeClasses(next.class);
        if (safeClass) next.class = safeClass;
        else delete next.class;

        if (next.target === "_blank") {
          next.rel = "noopener noreferrer";
        }
        return { tagName, attribs: next };
      },
      "*": (tagName, attribs) => {
        if (!attribs.class) return { tagName, attribs };
        const next: sanitizeHtml.Attributes = { ...attribs };
        const safeClass = filterSafeClasses(next.class);
        if (safeClass) next.class = safeClass;
        else delete next.class;
        return { tagName, attribs: next };
      },
    },
  });
}
