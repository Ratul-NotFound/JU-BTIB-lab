"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import crypto from "crypto";
import { db } from "@/lib/db";
import { requireFacultyOrAdmin, requireRole } from "@/lib/auth-guard";
import { formatActionError } from "@/lib/action-error";
import { safeAssetUrlSchema } from "@/server/validators/schemas";
import { Role, AccountStatus, AcademicProgram, Prisma } from "@prisma/client";
import bcrypt from "bcryptjs";
import { z } from "zod";

const nonEmptyDefault = (fallback: string, maxLen = 200) =>
  z.preprocess(
    (v) => (typeof v === "string" && v.trim() === "" ? undefined : v),
    z.string().trim().max(maxLen).default(fallback)
  );

const studentRegisterSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(150),
  email: z.string().trim().email("Invalid institutional or student email").max(255),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(72, "Password cannot exceed 72 characters")
    .refine(
      (val) => Buffer.byteLength(val, "utf8") <= 72,
      "Password cannot exceed 72 bytes"
    ),
  studentId: z.string().trim().min(3, "Student / Registration ID is required").max(64),
  program: z.nativeEnum(AcademicProgram),
  department: nonEmptyDefault("Department of Biotechnology & Genetic Engineering"),
  institution: nonEmptyDefault("Jahangirnagar University"),
  sessionYear: z.string().trim().min(4, "Session is required (e.g. 2020-2021)").max(40),
  batch: z.string().max(60).optional(),
  supervisorId: z.string().max(64).optional(),
  supervisorName: z.string().max(150).optional(),
  thesisTitle: z.string().max(500).optional(),
  phone: z.string().trim().min(7, "Valid phone number is required").max(30),
  idCardPhotoUrl: safeAssetUrlSchema,
});

export type StudentRegisterInput = z.input<typeof studentRegisterSchema>;

async function checkRegistrationRateLimit(): Promise<string | null> {
  const headersList = await headers();
  const realIp =
    headersList.get("cf-connecting-ip") ||
    headersList.get("x-real-ip") ||
    headersList.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    "unknown";
  const pepper = process.env.AUTH_SECRET || "btib-reg-rate-limit";
  const ipKey = `reg:${crypto.createHmac("sha256", pepper).update(realIp).digest("hex").slice(0, 32)}`;

  const now = new Date();
  const attempt = await db.loginAttempt.findUnique({ where: { identifier: ipKey } });

  if (attempt?.lockedUntil && attempt.lockedUntil > now) {
    return "Too many registration requests from this network. Please wait before trying again.";
  }

  const windowExpired = !attempt || now.getTime() - attempt.lastAttemptAt.getTime() > 60 * 60 * 1000;
  const nextCount = windowExpired ? 1 : attempt.failedCount + 1;

  await db.loginAttempt.upsert({
    where: { identifier: ipKey },
    update: {
      failedCount: nextCount,
      lockedUntil: nextCount >= 8 ? new Date(now.getTime() + 60 * 60 * 1000) : null,
      lastAttemptAt: now,
    },
    create: {
      identifier: ipKey,
      failedCount: 1,
      lockedUntil: null,
      lastAttemptAt: now,
    },
  });

  return null;
}

/**
 * Public Student Registration Action:
 * Rate-limited, validates active supervisor FK before creating User + StudentProfile.
 */
export async function registerStudentAction(input: StudentRegisterInput) {
  try {
    const rateLimitErr = await checkRegistrationRateLimit();
    if (rateLimitErr) {
      return { success: false, error: rateLimitErr };
    }

    const validated = studentRegisterSchema.parse(input);
    const email = validated.email.toLowerCase().trim();
    const studentId = validated.studentId.trim();

    const [existingUser, existingStudentId] = await Promise.all([
      db.user.findUnique({ where: { email }, select: { id: true } }),
      db.studentProfile.findUnique({ where: { studentId }, select: { id: true } }),
    ]);

    if (existingUser || existingStudentId) {
      return {
        success: false,
        error:
          "A registration already exists with these credentials (email or student ID). Please sign in or contact lab administration.",
      };
    }

    // Verify supervisor FK exists and is ACTIVE before creating user
    let supervisorId: string | null = null;
    let supervisorName = validated.supervisorName?.trim() || "";
    if (validated.supervisorId?.trim()) {
      const faculty = await db.facultyProfile.findUnique({
        where: { id: validated.supervisorId.trim() },
        include: { user: { select: { name: true } } },
      });
      if (!faculty || faculty.status !== AccountStatus.ACTIVE) {
        return {
          success: false,
          error: "The selected thesis supervisor is invalid or currently unavailable.",
        };
      }
      supervisorId = faculty.id;
      supervisorName = `${faculty.designation} ${faculty.user.name}`;
    }

    const passwordHash = await bcrypt.hash(validated.password, 12);

    const newUser = await db.user.create({
      data: {
        email,
        name: validated.name,
        passwordHash,
        role: Role.STUDENT,
        studentProfile: {
          create: {
            studentId,
            program: validated.program,
            department: validated.department,
            institution: validated.institution,
            sessionYear: validated.sessionYear,
            batch: validated.batch?.trim() || null,
            supervisorId,
            supervisorName: supervisorName || null,
            thesisTitle: validated.thesisTitle?.trim() || null,
            phone: validated.phone,
            idCardPhotoUrl: validated.idCardPhotoUrl || null,
            status: AccountStatus.PENDING_APPROVAL,
          },
        },
      },
      include: {
        studentProfile: true,
      },
    });

    await db.auditLog.create({
      data: {
        userId: newUser.id,
        userName: newUser.name,
        userEmail: newUser.email,
        action: "CREATE",
        entity: "StudentProfile",
        entityId: newUser.studentProfile?.id,
        details: {
          studentId,
          program: validated.program,
          supervisor: supervisorName,
        },
      },
    });

    revalidatePath("/admin/students");
    revalidatePath("/admin");
    revalidatePath("/faculty");
    revalidatePath("/faculty/students");

    return {
      success: true,
      message:
        "Registration submitted successfully. Your profile is pending faculty/administrator verification. You can log in to view your approval status.",
    };
  } catch (error: unknown) {
    return {
      success: false,
      error: formatActionError(error, "Failed to register student."),
    };
  }
}

/**
 * Approve a student profile (callable by assigned Faculty supervisor or Super Admin).
 */
export async function approveStudentAction(studentProfileId: string) {
  try {
    const { user, facultyProfile } = await requireFacultyOrAdmin();

    const student = await db.studentProfile.findUnique({
      where: { id: studentProfileId },
      include: { user: { select: { id: true, email: true } } },
    });

    if (!student) {
      return { success: false, error: "Student profile not found." };
    }

    if (user.role === Role.FACULTY) {
      if (!facultyProfile || student.supervisorId !== facultyProfile.id) {
        return {
          success: false,
          error: "You are only authorized to approve students assigned to your supervision.",
        };
      }
    }

    const updated = await db.studentProfile.update({
      where: { id: studentProfileId },
      data: {
        status: AccountStatus.ACTIVE,
        approvedAt: new Date(),
        approvedBy: `${user.name} (${user.email})`,
        rejectionReason: null,
      },
    });

    await db.auditLog.create({
      data: {
        userId: user.id,
        userName: user.name,
        userEmail: user.email,
        action: "UPDATE",
        entity: "StudentProfile",
        entityId: studentProfileId,
        details: { action: "APPROVE_STUDENT", studentEmail: student.user.email },
      },
    });

    revalidatePath("/admin/students");
    revalidatePath("/admin");
    revalidatePath("/faculty");
    revalidatePath("/faculty/students");
    revalidatePath("/portal");
    revalidatePath("/portal/book");
    revalidatePath("/portal/history");
    revalidatePath("/portal/profile");

    return { success: true, student: updated };
  } catch (error: unknown) {
    return {
      success: false,
      error: formatActionError(error, "Failed to approve student."),
    };
  }
}

const rejectReasonSchema = z.string().trim().max(1000).optional();

/**
 * Reject a student profile (callable by assigned Faculty supervisor or Super Admin).
 */
export async function rejectStudentAction(studentProfileId: string, reason: string) {
  try {
    const { user, facultyProfile } = await requireFacultyOrAdmin();
    const safeReason =
      rejectReasonSchema.parse(reason) || "Credentials or student ID could not be verified.";

    const student = await db.studentProfile.findUnique({
      where: { id: studentProfileId },
      include: { user: { select: { id: true, email: true } } },
    });

    if (!student) {
      return { success: false, error: "Student profile not found." };
    }

    if (user.role === Role.FACULTY) {
      if (!facultyProfile || student.supervisorId !== facultyProfile.id) {
        return {
          success: false,
          error: "You are only authorized to reject students assigned to your supervision.",
        };
      }
    }

    const updated = await db.studentProfile.update({
      where: { id: studentProfileId },
      data: {
        status: AccountStatus.REJECTED,
        rejectionReason: safeReason,
        approvedAt: null,
        approvedBy: `${user.name} (${user.email})`,
      },
    });

    await db.auditLog.create({
      data: {
        userId: user.id,
        userName: user.name,
        userEmail: user.email,
        action: "UPDATE",
        entity: "StudentProfile",
        entityId: studentProfileId,
        details: { action: "REJECT_STUDENT", reason: safeReason, studentEmail: student.user.email },
      },
    });

    revalidatePath("/admin/students");
    revalidatePath("/admin");
    revalidatePath("/faculty");
    revalidatePath("/faculty/students");
    revalidatePath("/portal");
    revalidatePath("/portal/book");
    revalidatePath("/portal/history");
    revalidatePath("/portal/profile");

    return { success: true, student: updated };
  } catch (error: unknown) {
    return {
      success: false,
      error: formatActionError(error, "Failed to reject student profile."),
    };
  }
}

/**
 * Suspend a student account and immediately revoke all active JWT sessions via tokenVersion bump.
 */
export async function suspendStudentAction(studentProfileId: string, reason?: string) {
  try {
    const adminUser = await requireRole([Role.SUPER_ADMIN]);
    const student = await db.studentProfile.findUnique({
      where: { id: studentProfileId },
      include: { user: { select: { id: true, email: true } } },
    });

    if (!student) {
      return { success: false, error: "Student profile not found." };
    }

    await db.$transaction([
      db.studentProfile.update({
        where: { id: studentProfileId },
        data: {
          status: AccountStatus.SUSPENDED,
          rejectionReason: reason?.trim() || "Account suspended by laboratory administration.",
        },
      }),
      db.user.update({
        where: { id: student.userId },
        data: { tokenVersion: { increment: 1 } },
      }),
    ]);

    await db.auditLog.create({
      data: {
        userId: adminUser.id,
        userName: adminUser.name,
        userEmail: adminUser.email,
        action: "UPDATE",
        entity: "StudentProfile",
        entityId: studentProfileId,
        details: { action: "SUSPEND_STUDENT", studentEmail: student.user.email, reason },
      },
    });

    revalidatePath("/admin/students");
    revalidatePath("/admin");
    revalidatePath("/faculty");
    revalidatePath("/faculty/students");
    revalidatePath("/portal");
    revalidatePath("/portal/book");
    revalidatePath("/portal/history");
    revalidatePath("/portal/profile");

    return { success: true };
  } catch (error: unknown) {
    return {
      success: false,
      error: formatActionError(error, "Failed to suspend student."),
    };
  }
}

/**
 * Get students for Admin or Faculty dashboard.
 * Strictly scopes FACULTY callers to their own supervisees.
 */
export async function getStudentsListAction(options?: {
  facultyId?: string;
  status?: AccountStatus;
}) {
  try {
    const { user, facultyProfile } = await requireFacultyOrAdmin();

    const where: Prisma.StudentProfileWhereInput = {};
    if (user.role === Role.FACULTY) {
      if (!facultyProfile) {
        return { success: true, students: [] };
      }
      where.supervisorId = facultyProfile.id;
    } else if (options?.facultyId) {
      where.supervisorId = options.facultyId;
    }

    if (options?.status) {
      where.status = options.status;
    }

    const students = await db.studentProfile.findMany({
      where,
      include: {
        user: { select: { id: true, name: true, email: true, createdAt: true } },
        supervisor: {
          include: {
            user: { select: { name: true, email: true } },
          },
        },
        _count: {
          select: {
            bookings: true,
            workLogs: true,
          },
        },
      },
      orderBy: [{ status: "asc" }, { createdAt: "desc" }],
      take: 300,
    });

    return { success: true, students };
  } catch (error: unknown) {
    return {
      success: false,
      error: formatActionError(error, "Failed to retrieve student directory."),
    };
  }
}
