"use server";

import { db } from "@/lib/db";
import { requireAuth, requireFacultyOrAdmin, requireActiveStudent } from "@/lib/auth-guard";
import { formatActionError } from "@/lib/action-error";
import { isChemicalItem } from "@/lib/equipment-utils";
import { BookingStatus, Prisma, Role } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { z } from "zod";

const createLogSchema = z.object({
  bookingId: z.string().max(64).optional(),
  equipmentId: z.string().min(1, "Please select the instrument used").max(64),
  title: z.string().trim().min(5, "Experiment title is required").max(250),
  protocolSummary: z
    .string()
    .trim()
    .min(10, "Summary of laboratory protocol is required")
    .max(10000),
  observations: z.string().max(10000).optional(),
  actualHoursUsed: z
    .number()
    .min(0.05, "Please enter hours used (e.g. 2.5)")
    .max(24, "Single run duration cannot exceed 24 hours"),
  dateConducted: z
    .string()
    .optional()
    .refine((v) => !v || !Number.isNaN(Date.parse(v)), "Invalid date conducted"),
});

export type CreateLogInput = z.infer<typeof createLogSchema>;

/**
 * Submit Experiment Log (Work History Entry):
 * Atomically verifies optional booking ownership/matching equipment and creates the log.
 */
export async function createExperimentLogAction(input: CreateLogInput) {
  try {
    const { user, profile } = await requireActiveStudent();
    if (!profile && user.role === Role.STUDENT) {
      return { success: false, error: "Student profile required to log lab work." };
    }

    const validated = createLogSchema.parse(input);
    const conductedDate = validated.dateConducted
      ? /^\d{4}-\d{2}-\d{2}$/.test(validated.dateConducted)
        ? new Date(`${validated.dateConducted}T12:00:00+06:00`)
        : new Date(validated.dateConducted)
      : new Date();

    const log = await db.$transaction(async (tx) => {
      const equipment = await tx.equipment.findUnique({
        where: { id: validated.equipmentId },
        select: { id: true, category: true, published: true, specifications: true },
      });

      if (!equipment) {
        throw new Error("Selected instrument was not found.");
      }

      if (
        isChemicalItem(
          equipment.category,
          equipment.specifications as Record<string, unknown> | null
        )
      ) {
        throw new Error("Chemicals and consumables cannot be logged as instrument runs.");
      }

      let linkedStudentProfileId: string | null = profile?.id || null;
      let linkedFacultyProfileId: string | null = null;

      // Verify booking ownership, status, and instrument match if linked
      if (validated.bookingId) {
        const booking = await tx.equipmentBooking.findUnique({
          where: { id: validated.bookingId },
          include: { experimentLog: { select: { id: true } } },
        });

        if (!booking) {
          throw new Error("Referenced booking was not found.");
        }

        const isAdmin = user.role === Role.SUPER_ADMIN || user.role === Role.EDITOR;
        const ownsBooking =
          (profile && booking.studentProfileId === profile.id) ||
          booking.bookedByUserId === user.id;

        if (!ownsBooking && !isAdmin) {
          throw new Error("You are not authorized to attach a log to this booking.");
        }
        if (booking.status === BookingStatus.CANCELLED) {
          throw new Error("Cannot attach an experiment log to a cancelled booking.");
        }
        if (!isAdmin && booking.startTime > new Date(Date.now() + 5 * 60 * 1000)) {
          throw new Error(
            "You can record an experiment log once your reserved slot has started."
          );
        }
        if (booking.equipmentId !== validated.equipmentId) {
          throw new Error("Selected instrument does not match the linked booking.");
        }
        if (booking.experimentLog) {
          throw new Error("An experiment log has already been recorded for this booking.");
        }

        linkedStudentProfileId = booking.studentProfileId ?? profile?.id ?? null;
        linkedFacultyProfileId = booking.facultyProfileId ?? null;
      }

      const created = await tx.experimentLog.create({
        data: {
          studentProfileId: linkedStudentProfileId,
          loggedByFacultyId: linkedFacultyProfileId,
          loggedByUserId: user.id,
          bookingId: validated.bookingId || null,
          equipmentId: validated.equipmentId,
          title: validated.title,
          protocolSummary: validated.protocolSummary,
          observations: validated.observations?.trim() || null,
          actualHoursUsed: validated.actualHoursUsed,
          dateConducted: conductedDate,
        },
        include: {
          equipment: { select: { name: true, category: true } },
        },
      });

      if (validated.bookingId) {
        await tx.equipmentBooking.update({
          where: { id: validated.bookingId },
          data: { status: BookingStatus.COMPLETED },
        });
      }

      return created;
    });

    await db.auditLog.create({
      data: {
        userId: user.id,
        userName: user.name,
        userEmail: user.email,
        action: "CREATE",
        entity: "ExperimentLog",
        entityId: log.id,
        details: {
          title: log.title,
          instrument: log.equipment.name,
          hours: log.actualHoursUsed,
        },
      },
    });

    revalidatePath("/portal/history");
    revalidatePath("/portal");
    revalidatePath("/portal/book");
    revalidatePath("/admin/bookings");
    revalidatePath("/faculty/activity");
    revalidatePath("/faculty");
    revalidatePath("/admin");

    return {
      success: true,
      message: "Experiment log recorded successfully in your permanent research logbook.",
      log,
    };
  } catch (error: unknown) {
    if (
      error instanceof Error &&
      (error.message.includes("authorized") ||
        error.message.includes("cancelled") ||
        error.message.includes("does not match") ||
        error.message.includes("already been recorded") ||
        error.message.includes("not found"))
    ) {
      return { success: false, error: error.message };
    }
    return {
      success: false,
      error: formatActionError(error, "Failed to log experiment."),
    };
  }
}

/**
 * Faculty Sign-Off & Verification:
 * Enforces supervisor ownership for FACULTY role and prevents overwriting existing sign-offs.
 */
export async function verifyExperimentLogAction(logId: string) {
  try {
    const { user, facultyProfile } = await requireFacultyOrAdmin();

    const log = await db.experimentLog.findUnique({
      where: { id: logId },
      include: {
        studentProfile: {
          include: { user: { select: { name: true, email: true } } },
        },
      },
    });

    if (!log) {
      return { success: false, error: "Experiment log not found." };
    }

    // Cross-supervisor authorization enforcement
    if (user.role === Role.FACULTY) {
      if (!facultyProfile || log.studentProfile?.supervisorId !== facultyProfile.id) {
        return {
          success: false,
          error: "You can only verify experiment logs for students under your supervision.",
        };
      }
      if (log.verifiedAt) {
        return {
          success: false,
          error: "This experiment log has already been verified.",
        };
      }
    }

    const updated = await db.experimentLog.update({
      where: { id: logId },
      data: {
        verifiedBy: `${user.name} (${user.email})`,
        verifiedAt: new Date(),
        facultyId: facultyProfile?.id || null,
      },
    });

    await db.auditLog.create({
      data: {
        userId: user.id,
        userName: user.name,
        userEmail: user.email,
        action: "UPDATE",
        entity: "ExperimentLog",
        entityId: logId,
        details: {
          action: "SIGN_OFF_LOG",
          studentName: log.studentProfile?.user.name || "Lab Researcher",
          experimentTitle: log.title,
        },
      },
    });

    revalidatePath("/faculty/activity");
    revalidatePath("/faculty");
    revalidatePath("/portal/history");
    revalidatePath("/admin/bookings");
    revalidatePath("/portal");
    revalidatePath("/admin");

    return {
      success: true,
      message: "Experiment log verified and signed off successfully.",
      log: updated,
    };
  } catch (error: unknown) {
    return {
      success: false,
      error: formatActionError(error, "Failed to sign off on experiment log."),
    };
  }
}

/**
 * Get Student Work History:
 * Strictly scoped to self (STUDENT), assigned supervisor (FACULTY), or Admin.
 */
export async function getStudentWorkHistoryAction(studentProfileId?: string) {
  try {
    const user = await requireAuth();

    let targetStudentId = studentProfileId;

    if (user.role === Role.STUDENT) {
      const ownProfile = await db.studentProfile.findUnique({
        where: { userId: user.id },
        select: { id: true },
      });
      if (!ownProfile) {
        return { success: false, error: "Student profile not found." };
      }
      if (targetStudentId && targetStudentId !== ownProfile.id) {
        return { success: false, error: "You are not authorized to view another scholar's work history." };
      }
      targetStudentId = ownProfile.id;
    } else if (user.role === Role.FACULTY) {
      if (!targetStudentId) {
        return { success: false, error: "Student profile ID is required." };
      }
      const [facultyProfile, targetStudent] = await Promise.all([
        db.facultyProfile.findUnique({ where: { userId: user.id }, select: { id: true } }),
        db.studentProfile.findUnique({
          where: { id: targetStudentId },
          select: { id: true, supervisorId: true },
        }),
      ]);
      if (!targetStudent) {
        return { success: false, error: "Student profile not found." };
      }
      if (!facultyProfile || targetStudent.supervisorId !== facultyProfile.id) {
        return {
          success: false,
          error: "You are only authorized to view work history for your supervised students.",
        };
      }
    } else if (!targetStudentId) {
      const ownProfile = await db.studentProfile.findUnique({
        where: { userId: user.id },
        select: { id: true },
      });
      if (!ownProfile) {
        return { success: false, error: "Student profile not found." };
      }
      targetStudentId = ownProfile.id;
    }

    const [logs, bookings, student, hoursAgg] = await Promise.all([
      db.experimentLog.findMany({
        where: { studentProfileId: targetStudentId },
        include: {
          equipment: { select: { name: true, category: true } },
          faculty: { include: { user: { select: { name: true } } } },
        },
        orderBy: { dateConducted: "desc" },
        take: 200,
      }),
      db.equipmentBooking.findMany({
        where: { studentProfileId: targetStudentId },
        include: {
          equipment: { select: { name: true, category: true } },
        },
        orderBy: { startTime: "desc" },
        take: 200,
      }),
      db.studentProfile.findUnique({
        where: { id: targetStudentId },
        select: {
          id: true,
          studentId: true,
          program: true,
          department: true,
          institution: true,
          sessionYear: true,
          batch: true,
          thesisTitle: true,
          status: true,
          user: { select: { name: true, email: true, createdAt: true } },
          supervisor: { select: { user: { select: { name: true } } } },
        },
      }),
      db.experimentLog.aggregate({
        where: { studentProfileId: targetStudentId },
        _sum: { actualHoursUsed: true },
        _count: { id: true },
      }),
    ]);

    const totalHours = hoursAgg._sum.actualHoursUsed ?? 0;

    return {
      success: true,
      data: {
        student,
        totalHoursLogged: Math.round(totalHours * 10) / 10,
        logsCount: hoursAgg._count.id,
        bookingsCount: bookings.length,
        logs,
        bookings,
      },
    };
  } catch (error: unknown) {
    return {
      success: false,
      error: formatActionError(error, "Failed to fetch student work history."),
    };
  }
}

/**
 * Tracing Query for Faculty & Admins:
 * Strictly scopes FACULTY users to their own supervised students (ignores caller-supplied facultyId).
 */
export async function traceDepartmentExperimentLogsAction(options?: {
  studentProfileId?: string;
  equipmentId?: string;
  facultyId?: string;
}) {
  try {
    const { user, facultyProfile } = await requireFacultyOrAdmin();

    const where: Prisma.ExperimentLogWhereInput = {};
    if (options?.studentProfileId) {
      where.studentProfileId = options.studentProfileId;
    }
    if (options?.equipmentId) {
      where.equipmentId = options.equipmentId;
    }

    if (user.role === Role.FACULTY) {
      if (!facultyProfile) {
        return { success: true, logs: [] };
      }
      where.studentProfile = { supervisorId: facultyProfile.id };
    } else if (options?.facultyId) {
      where.studentProfile = { supervisorId: options.facultyId };
    }

    const logs = await db.experimentLog.findMany({
      where,
      include: {
        studentProfile: {
          select: {
            id: true,
            studentId: true,
            program: true,
            supervisorId: true,
            user: { select: { name: true, email: true } },
            supervisor: { select: { user: { select: { name: true } } } },
          },
        },
        loggedByFaculty: {
          select: {
            designation: true,
            user: { select: { name: true, email: true } },
          },
        },
        loggedByUser: {
          select: { name: true, email: true, role: true },
        },
        equipment: { select: { name: true, category: true } },
      },
      orderBy: { dateConducted: "desc" },
      take: 300,
    });

    return { success: true, logs };
  } catch (error: unknown) {
    return {
      success: false,
      error: formatActionError(error, "Failed to trace experiment logs."),
    };
  }
}
