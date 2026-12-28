"use server";

import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth-guard";
import {
  teamMemberSchema,
  teamMemberUpdateSchema,
  reorderItemsSchema,
  type TeamMemberInput,
} from "@/server/validators/schemas";
import { invalidateCache, CACHE_TAGS } from "@/server/cache";
import { formatActionError } from "@/lib/action-error";
import { Prisma, Role } from "@prisma/client";
import { logAuditAsync } from "@/lib/audit";

function toNullableJson(val: unknown): Prisma.InputJsonValue | typeof Prisma.DbNull | undefined {
  if (val === undefined) return undefined;
  if (val === null) return Prisma.DbNull;
  return val as Prisma.InputJsonValue;
}

export async function createTeamMember(input: TeamMemberInput) {
  try {
    const user = await requireRole([Role.SUPER_ADMIN, Role.EDITOR]);
    const validated = teamMemberSchema.parse(input);

    const { projectIds = [], publicationIds = [], ...data } = validated;

    const member = await db.teamMember.create({
      data: {
        ...data,
        profileLinks: toNullableJson(data.profileLinks),
        personalProjects: toNullableJson(data.personalProjects),
        personalPublications: toNullableJson(data.personalPublications),
        education: toNullableJson(data.education),
        awards: toNullableJson(data.awards),
        projects: {
          create: projectIds.map((projectId) => ({
            projectId,
          })),
        },
        publications: {
          create: publicationIds.map((publicationId) => ({
            publicationId,
          })),
        },
      },
    });

    logAuditAsync({
      userId: user.id,
      userName: user.name,
      userEmail: user.email,
      action: "CREATE",
      entity: "TeamMember",
      entityId: member.id,
      details: { name: member.name, role: member.category },
    });

    invalidateCache(CACHE_TAGS.TEAM);
    invalidateCache(CACHE_TAGS.PROJECTS);
    invalidateCache(CACHE_TAGS.PUBLICATIONS);
    return { success: true, data: member };
  } catch (error) {
    throw new Error(formatActionError(error, "Failed to create team member"));
  }
}

export async function updateTeamMember(id: string, input: Partial<TeamMemberInput>) {
  try {
    const user = await requireRole([Role.SUPER_ADMIN, Role.EDITOR]);
    const validated = teamMemberUpdateSchema.parse(input);

    const hasProjectIds = input.projectIds !== undefined;
    const hasPublicationIds = input.publicationIds !== undefined;

    const updated = await db.teamMember.update({
      where: { id },
      data: {
        ...(input.name !== undefined && { name: validated.name }),
        ...(input.slug !== undefined && { slug: validated.slug }),
        ...(input.category !== undefined && { category: validated.category }),
        ...(input.title !== undefined && { title: validated.title }),
        ...(input.bio !== undefined && { bio: validated.bio }),
        ...(input.photoUrl !== undefined && { photoUrl: validated.photoUrl }),
        ...(input.email !== undefined && { email: validated.email }),
        ...(input.interests !== undefined && { interests: validated.interests }),
        ...(input.joinYear !== undefined && { joinYear: validated.joinYear }),
        ...(input.leaveYear !== undefined && { leaveYear: validated.leaveYear }),
        ...(input.order !== undefined && { order: validated.order }),
        ...(input.published !== undefined && { published: validated.published }),
        ...(input.profileLinks !== undefined && {
          profileLinks: toNullableJson(validated.profileLinks),
        }),
        ...(input.personalProjects !== undefined && {
          personalProjects: toNullableJson(validated.personalProjects),
        }),
        ...(input.personalPublications !== undefined && {
          personalPublications: toNullableJson(validated.personalPublications),
        }),
        ...(input.education !== undefined && {
          education: toNullableJson(validated.education),
        }),
        ...(input.awards !== undefined && {
          awards: toNullableJson(validated.awards),
        }),
        ...(hasProjectIds && {
          projects: {
            deleteMany: {},
            create: (validated.projectIds || []).map((projectId) => ({
              projectId,
            })),
          },
        }),
        ...(hasPublicationIds && {
          publications: {
            deleteMany: {},
            create: (validated.publicationIds || []).map((publicationId) => ({
              publicationId,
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
      entity: "TeamMember",
      entityId: id,
      details: { name: updated.name },
    });

    invalidateCache(CACHE_TAGS.TEAM);
    invalidateCache(CACHE_TAGS.PROJECTS);
    invalidateCache(CACHE_TAGS.PUBLICATIONS);
    return { success: true, data: updated };
  } catch (error) {
    throw new Error(formatActionError(error, "Failed to update team member"));
  }
}

export async function deleteTeamMember(id: string) {
  try {
    const user = await requireRole([Role.SUPER_ADMIN, Role.EDITOR]);

    const deleted = await db.teamMember.delete({
      where: { id },
    });

    logAuditAsync({
      userId: user.id,
      userName: user.name,
      userEmail: user.email,
      action: "DELETE",
      entity: "TeamMember",
      entityId: id,
      details: { name: deleted.name },
    });

    invalidateCache(CACHE_TAGS.TEAM);
    invalidateCache(CACHE_TAGS.PROJECTS);
    invalidateCache(CACHE_TAGS.PUBLICATIONS);
    return { success: true };
  } catch (error) {
    throw new Error(formatActionError(error, "Failed to delete team member"));
  }
}

export async function reorderTeamMembers(items: { id: string; order: number }[]) {
  try {
    const user = await requireRole([Role.SUPER_ADMIN, Role.EDITOR]);
    const validated = reorderItemsSchema.parse(items);

    await db.$transaction(
      validated.map((item) =>
        db.teamMember.update({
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
      entity: "TeamMember",
      details: { action: "REORDER", count: validated.length },
    });

    invalidateCache(CACHE_TAGS.TEAM);
    return { success: true };
  } catch (error) {
    throw new Error(formatActionError(error, "Failed to reorder team members"));
  }
}
