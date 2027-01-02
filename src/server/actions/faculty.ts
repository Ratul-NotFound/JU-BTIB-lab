"use server";

import { revalidatePath } from "next/cache";
import crypto from "crypto";
import { db } from "@/lib/db";
import { requireRole, requireFacultyOrAdmin } from "@/lib/auth-guard";
import { formatActionError } from "@/lib/action-error";
import { Role, AccountStatus, MemberCategory } from "@prisma/client";
import { invalidateCache, CACHE_TAGS } from "@/server/cache";
import bcrypt from "bcryptjs";
import { z } from "zod";

function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\w\s-]/g, "")
    .trim()
    .replace(/[\s_-]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function generateTemporaryPassword(): string {
  // 16-char cryptographically random temporary credential
  return `Btib!${crypto.randomBytes(9).toString("base64url")}`;
}

const nonEmptyDefault = (fallback: string, maxLen = 200) =>
  z.preprocess(
    (v) => (typeof v === "string" && v.trim() === "" ? undefined : v),
    z.string().trim().max(maxLen).default(fallback)
  );

const createFacultySchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(150),
  email: z.string().trim().email("Valid institutional email required").max(255),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(72, "Password cannot exceed 72 characters")
    .refine(
      (val) => Buffer.byteLength(val, "utf8") <= 72,
      "Password cannot exceed 72 bytes"
    )
    .optional()
    .or(z.literal("")),
  designation: nonEmptyDefault("Professor", 150),
  department: nonEmptyDefault("Department of Biotechnology & Genetic Engineering"),
  institution: nonEmptyDefault("Jahangirnagar University"),
  employeeId: z.string().max(64).optional(),
  phone: z.string().max(30).optional(),
  officeRoom: z.string().max(100).optional(),
  researchFocus: z.string().max(2000).optional(),
});

export type CreateFacultyInput = z.input<typeof createFacultySchema>;

/**
 * Super Admin Generator: Directly provision a Faculty account.
 * Generates a secure random password if blank and syncs with Public Team Roster.
 */
export async function createFacultyAccountAction(input: CreateFacultyInput) {
  try {
    const adminUser = await requireRole([Role.SUPER_ADMIN]);
    const validated = createFacultySchema.parse(input);
    const email = validated.email.toLowerCase().trim();

    const existing = await db.user.findUnique({ where: { email }, select: { id: true } });
    if (existing) {
      return { success: false, error: "An account with this email address already exists." };
    }

    const plainPassword =
      validated.password && validated.password.trim().length >= 8
        ? validated.password
        : generateTemporaryPassword();

    const passwordHash = await bcrypt.hash(plainPassword, 12);

    const faculty = await db.user.create({
      data: {
        email,
        name: validated.name,
        passwordHash,
        role: Role.FACULTY,
        facultyProfile: {
          create: {
            designation: validated.designation,
            department: validated.department,
            institution: validated.institution,
            employeeId: validated.employeeId?.trim() || null,
            phone: validated.phone?.trim() || null,
            officeRoom: validated.officeRoom?.trim() || null,
            researchFocus: validated.researchFocus?.trim() || null,
            status: AccountStatus.ACTIVE,
          },
        },
      },
      include: {
        facultyProfile: true,
      },
    });

    let syncedToTeam = false;
    try {
      const existingTeamMember = await db.teamMember.findFirst({
        where: { email: { equals: email, mode: "insensitive" } },
      });

      if (!existingTeamMember) {
        const baseSlug = slugify(validated.name) || `faculty-${Date.now()}`;
        let uniqueSlug = baseSlug;
        let counter = 1;
        while (await db.teamMember.findUnique({ where: { slug: uniqueSlug }, select: { id: true } })) {
          uniqueSlug = `${baseSlug}-${counter++}`;
        }

        const bioText =
          validated.researchFocus?.trim() ||
          `${validated.designation} at the ${validated.department}, ${validated.institution}.`;
        const interestsList = validated.researchFocus
          ? validated.researchFocus.split(",").map((s) => s.trim()).filter(Boolean)
          : ["Biotechnology", "Genetic Engineering"];

        await db.teamMember.create({
          data: {
            slug: uniqueSlug,
            name: validated.name,
            category: MemberCategory.PI_FACULTY,
            title: validated.designation,
            email,
            bio: bioText,
            interests: interestsList,
            joinYear: new Date().getFullYear(),
            published: true,
            order: 0,
          },
        });
      } else {
        await db.teamMember.update({
          where: { id: existingTeamMember.id },
          data: {
            category: MemberCategory.PI_FACULTY,
            title: existingTeamMember.title || validated.designation,
          },
        });
      }
      syncedToTeam = true;
    } catch (syncError) {
      console.warn("Auto-sync to TeamMember warning:", syncError);
    }

    await db.auditLog.create({
      data: {
        userId: adminUser.id,
        userName: adminUser.name,
        userEmail: adminUser.email,
        action: "CREATE",
        entity: "FacultyProfile",
        entityId: faculty.facultyProfile?.id,
        details: {
          createdFor: faculty.name,
          email: faculty.email,
          designation: validated.designation,
          syncedToTeam,
        },
      },
    });

    invalidateCache(CACHE_TAGS.TEAM);
    revalidatePath("/admin/faculty");
    revalidatePath("/admin/team");
    revalidatePath("/admin");
    revalidatePath("/register");
    revalidatePath("/team");
    revalidatePath("/faculty");
    revalidatePath("/faculty/students");

    return {
      success: true,
      message: `Faculty account for ${faculty.name} provisioned successfully${syncedToTeam ? " and synchronized with Public Team Roster" : ""}.`,
      generatedPassword: plainPassword,
      faculty,
    };
  } catch (error: unknown) {
    return {
      success: false,
      error: formatActionError(error, "Failed to create faculty account."),
    };
  }
}

/**
 * Super Admin Action: Bi-directional O(F + T) synchronization between FacultyProfile and TeamMember.
 */
export async function syncAllFacultyWithTeamAction() {
  try {
    const adminUser = await requireRole([Role.SUPER_ADMIN]);
    const [activeFaculty, allTeamMembers] = await Promise.all([
      db.facultyProfile.findMany({
        where: { status: AccountStatus.ACTIVE },
        include: { user: { select: { name: true, email: true } } },
      }),
      db.teamMember.findMany({
        select: { id: true, name: true, email: true, slug: true, category: true, title: true },
      }),
    ]);

    const byEmail = new Map<string, (typeof allTeamMembers)[number]>();
    const byName = new Map<string, (typeof allTeamMembers)[number]>();
    const usedSlugs = new Set<string>();

    for (const tm of allTeamMembers) {
      usedSlugs.add(tm.slug);
      if (tm.email) byEmail.set(tm.email.toLowerCase().trim(), tm);
      byName.set(tm.name.toLowerCase().trim(), tm);
    }

    let syncedCount = 0;
    let createdCount = 0;

    for (const fp of activeFaculty) {
      const facEmail = fp.user.email.toLowerCase().trim();
      const facName = fp.user.name.trim();

      const match = byEmail.get(facEmail) || byName.get(facName.toLowerCase());

      if (match) {
        const needsUpdate =
          match.category !== MemberCategory.PI_FACULTY ||
          match.email?.toLowerCase().trim() !== facEmail;

        if (needsUpdate) {
          await db.teamMember.update({
            where: { id: match.id },
            data: {
              category: MemberCategory.PI_FACULTY,
              email: facEmail,
              title: match.title || fp.designation,
            },
          });
          syncedCount++;
        }
      } else {
        const baseSlug = slugify(facName) || `faculty-${Date.now()}`;
        let uniqueSlug = baseSlug;
        let counter = 1;
        while (usedSlugs.has(uniqueSlug)) {
          uniqueSlug = `${baseSlug}-${counter++}`;
        }
        usedSlugs.add(uniqueSlug);

        await db.teamMember.create({
          data: {
            slug: uniqueSlug,
            name: facName,
            category: MemberCategory.PI_FACULTY,
            title: fp.designation,
            email: facEmail,
            bio:
              fp.researchFocus?.trim() ||
              `${fp.designation} at the ${fp.department}, ${fp.institution}.`,
            interests: fp.researchFocus
              ? fp.researchFocus.split(",").map((s) => s.trim()).filter(Boolean)
              : ["Biotechnology", "Genetic Engineering"],
            joinYear: new Date().getFullYear(),
            published: true,
            order: 0,
          },
        });
        createdCount++;
      }
    }

    await db.auditLog.create({
      data: {
        userId: adminUser.id,
        userName: adminUser.name,
        userEmail: adminUser.email,
        action: "UPDATE",
        entity: "FacultyProfile",
        details: { action: "SYNC_FACULTY_TEAM", createdCount, syncedCount },
      },
    });

    invalidateCache(CACHE_TAGS.TEAM);
    revalidatePath("/admin/faculty");
    revalidatePath("/admin/team");
    revalidatePath("/team");

    return {
      success: true,
      message: `Sync successful! ${createdCount} public profile(s) created, ${syncedCount} profile(s) updated, and all active faculty supervisors verified.`,
    };
  } catch (error: unknown) {
    return {
      success: false,
      error: formatActionError(error, "Failed to sync faculty with team."),
    };
  }
}

/**
 * Super Admin Action: Provision a Faculty Supervisor Portal account from an existing TeamMember
 * with a cryptographically random one-time temporary password (never hardcoded).
 */
export async function provisionFacultyFromTeamMemberAction(teamMemberId: string) {
  try {
    const adminUser = await requireRole([Role.SUPER_ADMIN]);
    const member = await db.teamMember.findUnique({
      where: { id: teamMemberId },
    });
    if (!member) {
      return { success: false, error: "Team member not found." };
    }
    if (!member.email) {
      return { success: false, error: "Team member does not have an email address specified." };
    }

    const email = member.email.toLowerCase().trim();
    const existingUser = await db.user.findUnique({
      where: { email },
      include: { facultyProfile: true, studentProfile: true },
    });

    if (existingUser?.facultyProfile) {
      return {
        success: false,
        error: "A faculty supervisor account already exists for this email.",
      };
    }

    if (existingUser?.studentProfile?.status === AccountStatus.SUSPENDED) {
      return {
        success: false,
        error:
          "Cannot upgrade this account because its existing student profile is suspended. Reactivate or review the student account first.",
      };
    }

    const tempPassword = generateTemporaryPassword();
    let provisionedProfileId: string;

    if (existingUser) {
      provisionedProfileId = await db.$transaction(async (tx) => {
        const createdProfile = await tx.facultyProfile.create({
          data: {
            userId: existingUser.id,
            designation: member.title || "Professor",
            department: "Department of Biotechnology & Genetic Engineering",
            institution: "Jahangirnagar University",
            researchFocus: member.bio || (member.interests && member.interests.join(", ")) || null,
            status: AccountStatus.ACTIVE,
          },
        });
        if (existingUser.role !== Role.SUPER_ADMIN) {
          await tx.user.update({
            where: { id: existingUser.id },
            data: { role: Role.FACULTY, tokenVersion: { increment: 1 } },
          });
        }
        if (member.category !== MemberCategory.PI_FACULTY) {
          await tx.teamMember.update({
            where: { id: teamMemberId },
            data: { category: MemberCategory.PI_FACULTY },
          });
        }
        return createdProfile.id;
      });
    } else {
      const passwordHash = await bcrypt.hash(tempPassword, 12);
      provisionedProfileId = await db.$transaction(async (tx) => {
        const created = await tx.user.create({
          data: {
            email,
            name: member.name,
            passwordHash,
            role: Role.FACULTY,
            facultyProfile: {
              create: {
                designation: member.title || "Professor",
                department: "Department of Biotechnology & Genetic Engineering",
                institution: "Jahangirnagar University",
                researchFocus:
                  member.bio || (member.interests && member.interests.join(", ")) || null,
                status: AccountStatus.ACTIVE,
              },
            },
          },
          include: { facultyProfile: { select: { id: true } } },
        });
        if (member.category !== MemberCategory.PI_FACULTY) {
          await tx.teamMember.update({
            where: { id: teamMemberId },
            data: { category: MemberCategory.PI_FACULTY },
          });
        }
        return created.facultyProfile?.id || created.id;
      });
    }

    await db.auditLog.create({
      data: {
        userId: adminUser.id,
        userName: adminUser.name,
        userEmail: adminUser.email,
        action: "CREATE",
        entity: "FacultyProfile",
        entityId: provisionedProfileId,
        details: {
          action: "PROVISION_FROM_TEAM",
          teamMemberId,
          email,
          existingUserUpgraded: Boolean(existingUser),
        },
      },
    });

    invalidateCache(CACHE_TAGS.TEAM);
    revalidatePath("/admin");
    revalidatePath("/admin/faculty");
    revalidatePath("/admin/team");
    revalidatePath("/faculty/students");
    revalidatePath("/register");

    return {
      success: true,
      message: existingUser
        ? `Supervisor portal access enabled for existing user ${member.name} (${email}).`
        : `Supervisor portal account provisioned for ${member.name}. Login: ${email} | Temporary Password: ${tempPassword} (please ask them to change it after first sign-in)`,
    };
  } catch (error: unknown) {
    return {
      success: false,
      error: formatActionError(error, "Failed to provision faculty account."),
    };
  }
}

/**
 * Public minimal faculty selector for `/register` (exposes ONLY id, name, designation).
 */
export async function getPublicFacultySupervisors() {
  try {
    const faculty = await db.facultyProfile.findMany({
      where: { status: AccountStatus.ACTIVE },
      select: {
        id: true,
        designation: true,
        user: { select: { name: true } },
      },
      orderBy: [{ designation: "asc" }, { user: { name: "asc" } }],
    });

    return faculty.map((f) => ({
      id: f.id,
      name: f.user.name,
      designation: f.designation,
    }));
  } catch (error) {
    console.error("Error fetching public faculty supervisors:", error);
    return [];
  }
}

/**
 * Admin-guarded active faculty directory enriched with public TeamMember links (O(F + T)).
 */
export async function getActiveFacultyList() {
  try {
    await requireRole([Role.SUPER_ADMIN, Role.EDITOR]);

    const [faculty, teamMembers] = await Promise.all([
      db.facultyProfile.findMany({
        where: { status: AccountStatus.ACTIVE },
        include: {
          user: { select: { id: true, name: true, email: true } },
          _count: { select: { supervisedStudents: true } },
        },
        orderBy: [{ designation: "asc" }, { user: { name: "asc" } }],
      }),
      db.teamMember.findMany({
        where: { category: MemberCategory.PI_FACULTY },
        select: {
          id: true,
          name: true,
          email: true,
          slug: true,
          photoUrl: true,
          published: true,
          category: true,
        },
      }),
    ]);

    const byEmail = new Map<string, (typeof teamMembers)[number]>();
    const byName = new Map<string, (typeof teamMembers)[number]>();
    for (const tm of teamMembers) {
      if (tm.email) byEmail.set(tm.email.toLowerCase().trim(), tm);
      byName.set(tm.name.toLowerCase().trim(), tm);
    }

    return faculty.map((f) => {
      const facEmail = f.user.email.toLowerCase().trim();
      const facName = f.user.name.toLowerCase().trim();
      const matched = byEmail.get(facEmail) || byName.get(facName);

      return {
        id: f.id,
        name: f.user.name,
        email: f.user.email,
        designation: f.designation,
        department: f.department,
        officeRoom: f.officeRoom,
        phone: f.phone,
        studentCount: f._count.supervisedStudents,
        teamMember: matched
          ? {
              id: matched.id,
              slug: matched.slug,
              photoUrl: matched.photoUrl,
              published: matched.published,
              category: matched.category,
            }
          : null,
      };
    });
  } catch (error) {
    console.error("Error fetching faculty list:", error);
    return [];
  }
}

/**
 * Get Faculty Portal Dashboard statistics.
 */
export async function getFacultyDashboardDataAction() {
  try {
    const { user, facultyProfile } = await requireFacultyOrAdmin();

    // Super Admins always see lab-wide overview; Faculty see their own supervisees & bookings
    const facultyId = user.role === Role.FACULTY ? facultyProfile?.id : undefined;
    if (!facultyId && user.role !== Role.SUPER_ADMIN) {
      return { success: false, error: "Faculty profile not found." };
    }

    const bookingScope = facultyId
      ? {
          OR: [
            { studentProfile: { supervisorId: facultyId } },
            { facultyProfileId: facultyId },
          ],
        }
      : {};

    const [
      supervisedStudents,
      totalStudentsCount,
      pendingStudents,
      recentBookings,
      activeBookingsCount,
      pendingLogs,
      totalPendingLogsCount,
    ] = await Promise.all([
      db.studentProfile.findMany({
        where: facultyId ? { supervisorId: facultyId } : {},
        include: { user: { select: { name: true, email: true } } },
        orderBy: { createdAt: "desc" },
        take: 100,
      }),
      db.studentProfile.count({
        where: facultyId ? { supervisorId: facultyId } : {},
      }),
      db.studentProfile.count({
        where: {
          status: AccountStatus.PENDING_APPROVAL,
          ...(facultyId ? { supervisorId: facultyId } : {}),
        },
      }),
      db.equipmentBooking.findMany({
        where: bookingScope,
        include: {
          equipment: { select: { name: true, category: true } },
          studentProfile: { include: { user: { select: { name: true, email: true } } } },
          facultyProfile: { include: { user: { select: { name: true, email: true } } } },
          bookedByUser: { select: { name: true, email: true, role: true } },
        },
        orderBy: { startTime: "desc" },
        take: 10,
      }),
      db.equipmentBooking.count({
        where: {
          ...bookingScope,
          status: { in: ["CONFIRMED", "IN_PROGRESS"] },
        },
      }),
      db.experimentLog.findMany({
        where: {
          verifiedAt: null,
          ...(facultyId ? { studentProfile: { supervisorId: facultyId } } : {}),
        },
        include: {
          studentProfile: { include: { user: { select: { name: true, email: true } } } },
          loggedByFaculty: { include: { user: { select: { name: true, email: true } } } },
          loggedByUser: { select: { name: true, email: true, role: true } },
          equipment: { select: { name: true } },
        },
        orderBy: { dateConducted: "desc" },
        take: 10,
      }),
      db.experimentLog.count({
        where: {
          verifiedAt: null,
          ...(facultyId ? { studentProfile: { supervisorId: facultyId } } : {}),
        },
      }),
    ]);

    return {
      success: true,
      data: {
        supervisedStudents,
        totalStudentsCount,
        pendingStudentsCount: pendingStudents,
        recentBookings,
        activeBookingsCount,
        pendingLogs,
        totalPendingLogsCount,
      },
    };
  } catch (error: unknown) {
    return {
      success: false,
      error: formatActionError(error, "Failed to load faculty dashboard."),
    };
  }
}
