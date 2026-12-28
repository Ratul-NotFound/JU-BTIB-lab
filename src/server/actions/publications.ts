"use server";

import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth-guard";
import { publicationSchema, type PublicationInput } from "@/server/validators/schemas";
import { invalidateCache, CACHE_TAGS } from "@/server/cache";
import { formatActionError } from "@/lib/action-error";
import { logAuditAsync } from "@/lib/audit";
import { Role } from "@prisma/client";

export async function createPublication(input: PublicationInput) {
  try {
    const user = await requireRole([Role.SUPER_ADMIN, Role.EDITOR]);
    const validated = publicationSchema.parse(input);

    const { areaIds = [], teamMemberIds = [], ...data } = validated;

    const publication = await db.publication.create({
      data: {
        ...data,
        areas: {
          create: areaIds.map((areaId) => ({
            researchAreaId: areaId,
          })),
        },
        teamMembers: {
          create: teamMemberIds.map((memberId) => ({
            teamMemberId: memberId,
          })),
        },
      },
    });

    logAuditAsync({
      userId: user.id,
      userName: user.name,
      userEmail: user.email,
      action: "CREATE",
      entity: "Publication",
      entityId: publication.id,
      details: { title: publication.title, doi: publication.doi },
    });

    invalidateCache(CACHE_TAGS.PUBLICATIONS);
    return { success: true, data: publication };
  } catch (error) {
    throw new Error(formatActionError(error, "Failed to create publication"));
  }
}

export async function updatePublication(id: string, input: Partial<PublicationInput>) {
  try {
    const user = await requireRole([Role.SUPER_ADMIN, Role.EDITOR]);
    const validated = publicationSchema.partial().parse(input);

    // Guard against Zod .default() wiping existing relations when omitted
    const hasAreaIds = input.areaIds !== undefined;
    const hasTeamMemberIds = input.teamMemberIds !== undefined;

    const updated = await db.publication.update({
      where: { id },
      data: {
        ...(input.title !== undefined && { title: validated.title }),
        ...(input.authors !== undefined && { authors: validated.authors }),
        ...(input.venue !== undefined && { venue: validated.venue }),
        ...(input.year !== undefined && { year: validated.year }),
        ...(input.type !== undefined && { type: validated.type }),
        ...(input.doi !== undefined && { doi: validated.doi }),
        ...(input.url !== undefined && { url: validated.url }),
        ...(input.pdfUrl !== undefined && { pdfUrl: validated.pdfUrl }),
        ...(input.abstract !== undefined && { abstract: validated.abstract }),
        ...(input.bibtex !== undefined && { bibtex: validated.bibtex }),
        ...(input.featured !== undefined && { featured: validated.featured }),
        ...(input.needsReview !== undefined && { needsReview: validated.needsReview }),
        ...(input.published !== undefined && { published: validated.published }),
        ...(hasAreaIds && {
          areas: {
            deleteMany: {},
            create: (validated.areaIds || []).map((areaId) => ({
              researchAreaId: areaId,
            })),
          },
        }),
        ...(hasTeamMemberIds && {
          teamMembers: {
            deleteMany: {},
            create: (validated.teamMemberIds || []).map((memberId) => ({
              teamMemberId: memberId,
            })),
          },
        }),
      },
    });

    logAuditAsync({
      userId: user.id,
      userName: user.name,
      userEmail: user.email,
      action: "UPDATE",
      entity: "Publication",
      entityId: id,
      details: { title: updated.title },
    });

    invalidateCache(CACHE_TAGS.PUBLICATIONS);
    return { success: true, data: updated };
  } catch (error) {
    throw new Error(formatActionError(error, "Failed to update publication"));
  }
}

export async function deletePublication(id: string) {
  try {
    const user = await requireRole([Role.SUPER_ADMIN, Role.EDITOR]);

    const deleted = await db.publication.delete({
      where: { id },
    });

    logAuditAsync({
      userId: user.id,
      userName: user.name,
      userEmail: user.email,
      action: "DELETE",
      entity: "Publication",
      entityId: id,
      details: { title: deleted.title },
    });

    invalidateCache(CACHE_TAGS.PUBLICATIONS);
    return { success: true };
  } catch (error) {
    throw new Error(formatActionError(error, "Failed to delete publication"));
  }
}
