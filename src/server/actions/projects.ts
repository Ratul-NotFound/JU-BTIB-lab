"use server";

import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth-guard";
import {
  projectSchema,
  projectUpdateSchema,
  reorderItemsSchema,
  type ProjectInput,
} from "@/server/validators/schemas";
import { invalidateCache, CACHE_TAGS } from "@/server/cache";
import { formatActionError } from "@/lib/action-error";
import { logAuditAsync } from "@/lib/audit";
import { Role } from "@prisma/client";
import { sanitizeRichHtml } from "@/lib/sanitize";

export async function createProject(input: ProjectInput) {
  try {
    const user = await requireRole([Role.SUPER_ADMIN, Role.EDITOR]);
    const validated = projectSchema.parse(input);

    const { areaIds = [], teamMemberIds = [], ...data } = validated;

    const project = await db.project.create({
      data: {
        ...data,
        bodyHtml: data.bodyHtml ? sanitizeRichHtml(data.bodyHtml) : null,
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
      entity: "Project",
      entityId: project.id,
      details: { title: project.title, slug: project.slug },
    });

    invalidateCache(CACHE_TAGS.PROJECTS);
    return { success: true, data: project };
  } catch (error) {
    throw new Error(formatActionError(error, "Failed to create project"));
  }
}

export async function updateProject(id: string, input: Partial<ProjectInput>) {
  try {
    const user = await requireRole([Role.SUPER_ADMIN, Role.EDITOR]);
    const validated = projectUpdateSchema.parse(input);

    // Guard against Zod .default() overwriting omitted fields/relations on partial updates
    const hasAreaIds = input.areaIds !== undefined;
    const hasTeamMemberIds = input.teamMemberIds !== undefined;

    const updated = await db.project.update({
      where: { id },
      data: {
        ...(input.title !== undefined && { title: validated.title }),
        ...(input.slug !== undefined && { slug: validated.slug }),
        ...(input.summary !== undefined && { summary: validated.summary }),
        ...(input.bodyHtml !== undefined && {
          bodyHtml: validated.bodyHtml ? sanitizeRichHtml(validated.bodyHtml) : null,
        }),
        ...(input.status !== undefined && { status: validated.status }),
        ...(input.funder !== undefined && { funder: validated.funder }),
        ...(input.startYear !== undefined && { startYear: validated.startYear }),
        ...(input.endYear !== undefined && { endYear: validated.endYear }),
        ...(input.coverImage !== undefined && { coverImage: validated.coverImage }),
        ...(input.featured !== undefined && { featured: validated.featured }),
        ...(input.order !== undefined && { order: validated.order }),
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
      entity: "Project",
      entityId: id,
      details: { title: updated.title },
    });

    invalidateCache(CACHE_TAGS.PROJECTS);
    return { success: true, data: updated };
  } catch (error) {
    throw new Error(formatActionError(error, "Failed to update project"));
  }
}

export async function deleteProject(id: string) {
  try {
    const user = await requireRole([Role.SUPER_ADMIN, Role.EDITOR]);

    const deleted = await db.project.delete({
      where: { id },
    });

    logAuditAsync({
      userId: user.id,
      userName: user.name,
      userEmail: user.email,
      action: "DELETE",
      entity: "Project",
      entityId: id,
      details: { title: deleted.title },
    });

    invalidateCache(CACHE_TAGS.PROJECTS);
    return { success: true };
  } catch (error) {
    throw new Error(formatActionError(error, "Failed to delete project"));
  }
}

export async function reorderProjects(items: { id: string; order: number }[]) {
  try {
    const user = await requireRole([Role.SUPER_ADMIN, Role.EDITOR]);
    const validated = reorderItemsSchema.parse(items);

    await db.$transaction(
      validated.map((item) =>
        db.project.update({
          where: { id: item.id },
          data: { order: item.order },
        })
      )
    );

    logAuditAsync({
      userId: user.id,
      userName: user.name,
      userEmail: user.email,
      action: "UPDATE",
      entity: "Project",
      details: { action: "REORDER", count: validated.length },
    });

    invalidateCache(CACHE_TAGS.PROJECTS);
    return { success: true };
  } catch (error) {
    throw new Error(formatActionError(error, "Failed to reorder projects"));
  }
}
