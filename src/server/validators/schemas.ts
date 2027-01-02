import { z } from "zod";
import {
  ProjectStatus,
  PublicationType,
  MemberCategory,
  ActivityType,
  PostStatus,
} from "@prisma/client";

/**
 * Validates strictly http:// or https:// URLs (blocks javascript:, data:, vbscript:, //).
 */
export function isSafeHttpUrl(val: string): boolean {
  try {
    const parsed = new URL(val);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

/**
 * Validates either a safe site-relative path (`/images/...`, NOT `//evil.com`) or an http(s) URL.
 */
export function isSafeAssetOrLinkUrl(val: string): boolean {
  if (val.startsWith("/") && !val.startsWith("//")) {
    return !/[\r\n\0]/.test(val);
  }
  return isSafeHttpUrl(val);
}

const emptyToNull = (val: unknown) => {
  if (typeof val === "string" && val.trim() === "") return null;
  return val;
};

export const safeHttpUrlSchema = z.preprocess(
  emptyToNull,
  z
    .string()
    .max(2048, "URL is too long")
    .refine(isSafeHttpUrl, "URL must start with http:// or https://")
    .nullable()
    .optional()
);

export const safeAssetUrlSchema = z.preprocess(
  emptyToNull,
  z
    .string()
    .max(2048, "Asset URL is too long")
    .refine(
      isSafeAssetOrLinkUrl,
      "URL must be a relative path (starting with /) or a valid http(s) URL"
    )
    .nullable()
    .optional()
);

const safeLinkMapSchema = z
  .record(
    z.string().max(64),
    z
      .string()
      .max(2048)
      .refine((v) => v.trim() === "" || isSafeAssetOrLinkUrl(v.trim()), {
        message: "Links must be a valid http(s) URL or relative path",
      })
  )
  .nullable()
  .optional();

const bannerSlideSchema = z.object({
  id: z.string().max(120).optional(),
  src: z
    .string()
    .max(2048)
    .refine((v) => v.trim() === "" || isSafeAssetOrLinkUrl(v.trim()), {
      message: "Banner image src must be a valid path or http(s) URL",
    })
    .optional(),
  url: z
    .string()
    .max(2048)
    .refine((v) => v.trim() === "" || isSafeAssetOrLinkUrl(v.trim()), {
      message: "Banner image URL must be a valid path or http(s) URL",
    })
    .optional(),
  alt: z.string().max(300).optional(),
  caption: z.string().max(500).optional(),
});

const personalProjectItemSchema = z.object({
  id: z.string().max(120).optional(),
  title: z.string().max(300).optional(),
  role: z.string().max(200).optional(),
  funder: z.string().max(200).optional(),
  period: z.string().max(100).optional(),
  startYear: z.union([z.string().max(50), z.number()]).optional(),
  endYear: z.union([z.string().max(50), z.number()]).optional(),
  year: z.union([z.string().max(50), z.number()]).optional(),
  summary: z.string().max(5000).optional(),
  description: z.string().max(5000).optional(),
  link: safeAssetUrlSchema,
  status: z.string().max(60).optional(),
});

const personalPublicationItemSchema = z.object({
  id: z.string().max(120).optional(),
  title: z.string().max(500).optional(),
  authors: z.union([z.string().max(1000), z.array(z.string().max(200))]).optional(),
  venue: z.string().max(300).optional(),
  journal: z.string().max(300).optional(),
  year: z.union([z.string().max(20), z.number()]).optional(),
  doi: z.string().max(255).optional().nullable(),
  url: safeAssetUrlSchema,
  type: z.string().max(60).optional(),
});

const educationItemSchema = z.object({
  id: z.string().max(120).optional(),
  degree: z.string().max(300).optional(),
  institution: z.string().max(300).optional(),
  field: z.string().max(300).optional(),
  year: z.union([z.string().max(50), z.number()]).optional(),
  period: z.string().max(100).optional(),
  thesis: z.string().max(1000).optional(),
  details: z.string().max(2000).optional(),
});

const awardItemSchema = z.object({
  id: z.string().max(120).optional(),
  title: z.string().max(300).optional(),
  organization: z.string().max(300).optional(),
  issuer: z.string().max(300).optional(),
  year: z.union([z.string().max(50), z.number()]).optional(),
  description: z.string().max(2000).optional(),
});

// Site Settings Validator
export const siteSettingSchema = z.object({
  labName: z.string().min(2, "Lab name must be at least 2 characters").max(300),
  labShortName: z.string().min(2).max(100),
  departmentName: z.string().min(2).max(300),
  institutionName: z.string().min(2).max(300),
  address: z.string().min(5).max(500),
  contactEmail: z.string().email().max(255),
  tagline: z.string().min(2).max(300),
  heroHeading: z.string().min(5).max(400),
  heroSubheading: z.string().min(10).max(1200),
  heroBgImage: safeAssetUrlSchema,
  heroBgImageAlt: z.preprocess(emptyToNull, z.string().max(300).nullable().optional()),
  aboutHeroImage: safeAssetUrlSchema,
  liquidTreeImage: safeAssetUrlSchema,
  heritageCampusImage: safeAssetUrlSchema,
  labIntroImage: safeAssetUrlSchema,
  labLogoUrl: safeAssetUrlSchema,
  labLogoWhiteUrl: safeAssetUrlSchema,
  universityLogoUrl: safeAssetUrlSchema,
  universityLogoWhiteUrl: safeAssetUrlSchema,
  bannerImages: z.array(bannerSlideSchema).max(20).optional().nullable(),
  socialLinks: safeLinkMapSchema,
  defaultSeo: z.record(z.string().max(64), z.string().max(500)).optional().nullable(),
});

export type SiteSettingInput = z.infer<typeof siteSettingSchema>;

export const siteSettingPatchSchema = siteSettingSchema.partial();

export type SiteSettingPatchInput = z.infer<typeof siteSettingPatchSchema>;

// Content Block Validator
export const contentBlockSchema = z.object({
  key: z
    .string()
    .min(2)
    .max(120)
    .regex(/^[a-z0-9._-]+$/i, "Invalid content block key"),
  title: z.string().min(2).max(200),
  content: z
    .unknown()
    .refine(
      (v) => v !== null && typeof v === "object" && !Array.isArray(v),
      "Content block payload must be a JSON object"
    ),
});

export type ContentBlockInput = z.infer<typeof contentBlockSchema>;

// Research Area Validator
export const researchAreaSchema = z.object({
  title: z.string().min(2, "Title is required").max(250),
  slug: z
    .string()
    .min(2)
    .max(150)
    .regex(/^[a-z0-9-]+$/, "Slug must be lowercase alphanumeric with hyphens"),
  summary: z.string().min(10, "Summary must be at least 10 characters").max(4000),
  bodyHtml: z.string().max(100000).optional().nullable(),
  glyphKey: z.string().min(1, "Glyph key is required").max(60),
  coverImage: safeAssetUrlSchema,
  facility: z.preprocess(emptyToNull, z.string().max(200).nullable().optional()),
  cluster: z.preprocess(emptyToNull, z.string().max(200).nullable().optional()),
  focusTags: z.array(z.string().max(80)).max(30).default([]),
  order: z.coerce.number().int().min(0).max(10000).default(0),
  published: z.boolean().default(true),
});

export type ResearchAreaInput = z.infer<typeof researchAreaSchema>;

// Project Validator
const baseProjectSchema = z.object({
  title: z.string().min(2, "Title is required").max(300),
  slug: z
    .string()
    .min(2)
    .max(150)
    .regex(/^[a-z0-9-]+$/, "Slug must be lowercase alphanumeric with hyphens"),
  summary: z.string().min(10, "Summary must be at least 10 characters").max(5000),
  bodyHtml: z.string().max(100000).optional().nullable(),
  status: z.nativeEnum(ProjectStatus).default(ProjectStatus.ACTIVE),
  funder: z.preprocess(emptyToNull, z.string().max(300).nullable().optional()),
  startYear: z.coerce.number().int().min(2000).max(2100),
  endYear: z.coerce.number().int().min(2000).max(2100).optional().nullable(),
  coverImage: safeAssetUrlSchema,
  featured: z.boolean().default(false),
  order: z.coerce.number().int().min(0).max(10000).optional().default(0),
  published: z.boolean().optional().default(true),
  areaIds: z.array(z.string().max(64)).max(50).optional().default([]),
  teamMemberIds: z.array(z.string().max(64)).max(100).optional().default([]),
});

export const projectSchema = baseProjectSchema.refine(
  (data) => !data.endYear || data.endYear >= data.startYear,
  { message: "End year must be greater than or equal to start year", path: ["endYear"] }
);

export const projectUpdateSchema = baseProjectSchema
  .partial()
  .refine(
    (data) =>
      !data.endYear || !data.startYear || data.endYear >= data.startYear,
    { message: "End year must be greater than or equal to start year", path: ["endYear"] }
  );

export type ProjectInput = z.infer<typeof projectSchema>;

// Publication Validator
export const publicationSchema = z.object({
  title: z.string().min(2, "Title is required").max(500),
  authors: z.array(z.string().min(1).max(200)).min(1, "At least one author is required").max(100),
  venue: z.string().min(2, "Venue/Journal name is required").max(300),
  year: z.coerce.number().int().min(1970).max(2100),
  type: z.nativeEnum(PublicationType).default(PublicationType.JOURNAL),
  doi: z.preprocess(emptyToNull, z.string().max(255).nullable().optional()),
  url: safeHttpUrlSchema,
  pdfUrl: safeAssetUrlSchema,
  abstract: z.preprocess(emptyToNull, z.string().max(20000).nullable().optional()),
  bibtex: z.preprocess(emptyToNull, z.string().max(20000).nullable().optional()),
  featured: z.boolean().optional().default(false),
  needsReview: z.boolean().optional().default(false),
  published: z.boolean().optional().default(true),
  areaIds: z.array(z.string().max(64)).max(50).optional().default([]),
  teamMemberIds: z.array(z.string().max(64)).max(100).optional().default([]),
});

export type PublicationInput = z.infer<typeof publicationSchema>;

// Team Member Validator
const baseTeamMemberSchema = z.object({
  name: z.string().min(2, "Name is required").max(200),
  slug: z
    .string()
    .min(2)
    .max(150)
    .regex(/^[a-z0-9-]+$/, "Slug must be lowercase alphanumeric with hyphens"),
  category: z.nativeEnum(MemberCategory).default(MemberCategory.BSC_THESIS),
  title: z.preprocess(emptyToNull, z.string().max(200).nullable().optional()),
  bio: z.preprocess(emptyToNull, z.string().max(20000).nullable().optional()),
  photoUrl: safeAssetUrlSchema,
  email: z.preprocess(emptyToNull, z.string().email().max(255).nullable().optional()),
  profileLinks: safeLinkMapSchema,
  interests: z.array(z.string().max(120)).max(50).optional().default([]),
  personalProjects: z.array(personalProjectItemSchema).max(100).optional().nullable(),
  personalPublications: z.array(personalPublicationItemSchema).max(200).optional().nullable(),
  education: z.array(educationItemSchema).max(30).optional().nullable(),
  awards: z.array(awardItemSchema).max(50).optional().nullable(),
  joinYear: z.coerce.number().int().min(1970).max(2100),
  leaveYear: z.coerce.number().int().min(1970).max(2100).optional().nullable(),
  order: z.coerce.number().int().min(0).max(10000).optional().default(0),
  published: z.boolean().optional().default(true),
  projectIds: z.array(z.string().max(64)).max(100).optional().default([]),
  publicationIds: z.array(z.string().max(64)).max(200).optional().default([]),
});

export const teamMemberSchema = baseTeamMemberSchema.refine(
  (data) => !data.leaveYear || data.leaveYear >= data.joinYear,
  { message: "Leave year must be greater than or equal to join year", path: ["leaveYear"] }
);

export const teamMemberUpdateSchema = baseTeamMemberSchema
  .partial()
  .refine(
    (data) =>
      !data.leaveYear || !data.joinYear || data.leaveYear >= data.joinYear,
    { message: "Leave year must be greater than or equal to join year", path: ["leaveYear"] }
  );

export type TeamMemberInput = z.infer<typeof teamMemberSchema>;

// Equipment Validator
export const equipmentSchema = z.object({
  name: z.string().min(2, "Name is required").max(250),
  category: z.string().min(2, "Category is required").max(150),
  description: z.preprocess(emptyToNull, z.string().max(10000).nullable().optional()),
  specifications: z.record(z.string().max(120), z.string().max(1000)).optional().nullable(),
  imageUrl: safeAssetUrlSchema,
  order: z.coerce.number().int().min(0).max(10000).optional().default(0),
  published: z.boolean().optional().default(true),
});

export type EquipmentInput = z.infer<typeof equipmentSchema>;

// Activity Validator
export const activitySchema = z.object({
  title: z.string().min(2, "Title is required").max(300),
  slug: z
    .string()
    .min(2)
    .max(150)
    .regex(/^[a-z0-9-]+$/, "Slug must be lowercase alphanumeric with hyphens"),
  type: z.nativeEnum(ActivityType).default(ActivityType.SEMINAR),
  date: z.coerce.date(),
  location: z.preprocess(emptyToNull, z.string().max(300).nullable().optional()),
  bodyHtml: z.string().max(100000).optional().nullable(),
  coverImage: safeAssetUrlSchema,
  published: z.boolean().optional().default(true),
});

export type ActivityInput = z.infer<typeof activitySchema>;

// Blog Post Validator
export const blogPostSchema = z.object({
  title: z.string().min(2, "Title is required").max(300),
  slug: z
    .string()
    .min(2)
    .max(150)
    .regex(/^[a-z0-9-]+$/, "Slug must be lowercase alphanumeric with hyphens"),
  excerpt: z.string().min(5, "Excerpt is required").max(2000),
  bodyHtml: z.string().min(10, "Article content is required").max(150000),
  coverImage: safeAssetUrlSchema,
  authorName: z.string().min(1).max(150).default("BTIB Editorial"),
  categoryId: z.preprocess(emptyToNull, z.string().max(64).nullable().optional()),
  status: z.nativeEnum(PostStatus).default(PostStatus.DRAFT),
  publishedAt: z.coerce.date().optional().nullable(),
  readingTime: z.coerce.number().int().min(1).max(180).default(3),
  metaTitle: z.preprocess(emptyToNull, z.string().max(160).nullable().optional()),
  metaDescription: z.preprocess(emptyToNull, z.string().max(320).nullable().optional()),
  tagIds: z.array(z.string().max(64)).max(50).optional().default([]),
});

export type BlogPostInput = z.infer<typeof blogPostSchema>;

// Contact Message Validator (honeypot is inspected silently in action before throwing)
export const contactMessageSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(150),
  email: z.string().trim().email("Please provide a valid email address").max(255),
  subject: z.string().trim().min(3, "Subject must be at least 3 characters").max(250),
  message: z.string().trim().min(10, "Message must be at least 10 characters").max(10000),
  honeypot: z.string().max(500).optional(),
});

export type ContactMessageInput = z.infer<typeof contactMessageSchema>;

// Login Credentials Validator
export const loginSchema = z.object({
  email: z.string().trim().email("Invalid email address").max(255),
  password: z
    .string()
    .min(1, "Password is required")
    .max(72, "Password exceeds maximum length")
    .refine(
      (val) => Buffer.byteLength(val, "utf8") <= 72,
      "Password cannot exceed 72 bytes"
    ),
});

export type LoginInput = z.infer<typeof loginSchema>;

// Gallery Album Validator
export const galleryAlbumSchema = z.object({
  title: z.string().min(2, "Title is required").max(250),
  slug: z
    .string()
    .min(2)
    .max(150)
    .regex(/^[a-z0-9-]+$/, "Slug must be lowercase alphanumeric with hyphens"),
  description: z.preprocess(emptyToNull, z.string().max(4000).nullable().optional()),
  coverImage: safeAssetUrlSchema,
  activityId: z.preprocess(emptyToNull, z.string().max(64).nullable().optional()),
  order: z.coerce.number().int().min(0).max(10000).optional().default(0),
  published: z.boolean().optional().default(true),
});

// Gallery Image Validator
export const galleryImageSchema = z.object({
  albumId: z.string().min(1, "Album is required").max(64),
  cloudinaryPublicId: z.string().max(255).optional().default("direct_upload"),
  url: z
    .string()
    .min(1, "Valid image path or URL is required")
    .max(2048)
    .refine(isSafeAssetOrLinkUrl, "Image URL must be a relative path or valid http(s) URL"),
  width: z.coerce.number().int().min(1).max(20000).optional().default(1200),
  height: z.coerce.number().int().min(1).max(20000).optional().default(800),
  alt: z.string().min(1, "Alt text is required").max(300),
  caption: z.preprocess(emptyToNull, z.string().max(1000).nullable().optional()),
  order: z.coerce.number().int().min(0).max(10000).optional().default(0),
});

// Reorder items validator
export const reorderItemsSchema = z
  .array(
    z.object({
      id: z.string().min(1).max(64),
      order: z.number().int().min(0).max(100000),
    })
  )
  .min(1)
  .max(500);

export type GalleryImageInput = z.input<typeof galleryImageSchema>;
export type GalleryAlbumInput = z.input<typeof galleryAlbumSchema>;
