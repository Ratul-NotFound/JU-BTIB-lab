"use server";

import { db } from "@/lib/db";
import { requireAuth, requireActiveStudent, requireRole } from "@/lib/auth-guard";
import { formatActionError } from "@/lib/action-error";
import { isChemicalItem } from "@/lib/equipment-utils";
import { AccountStatus, BookingStatus, Role, Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { z } from "zod";

const LAB_TIMEZONE = "Asia/Dhaka";
const MIN_BOOKING_MINUTES = 15;
const MAX_BOOKING_HOURS = 12;
const MAX_ADVANCE_DAYS = 30;
const MAX_ACTIVE_STUDENT_BOOKINGS = 5;

const bookEquipmentSchema = z.object({
  equipmentId: z.string().min(1, "Please select an instrument").max(64),
  startTime: z.string().datetime("Valid start time required"),
  endTime: z.string().datetime("Valid end time required"),
  purpose: z
    .string()
    .trim()
    .min(5, "Please state the experiment / thesis objective")
    .max(2000, "Objective description is too long"),
  samples: z.string().max(1000).optional(),
  plannedConditions: z.string().max(1000).optional(),
  wasteNotes: z.string().max(1000).optional(),
});

export type BookEquipmentInput = z.infer<typeof bookEquipmentSchema>;

function formatLabTime(date: Date): string {
  return date.toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: LAB_TIMEZONE,
  });
}

function validateBookingWindow(start: Date, end: Date): string | null {
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    return "Invalid booking date or time.";
  }
  if (start >= end) {
    return "End time must be after start time.";
  }
  if (start < new Date(Date.now() - 5 * 60 * 1000)) {
    return "Cannot book slots in the past.";
  }
  const durationMinutes = (end.getTime() - start.getTime()) / (60 * 1000);
  if (durationMinutes < MIN_BOOKING_MINUTES) {
    return `Minimum booking duration is ${MIN_BOOKING_MINUTES} minutes.`;
  }
  if (durationMinutes > MAX_BOOKING_HOURS * 60) {
    return `Maximum single slot duration is ${MAX_BOOKING_HOURS} hours.`;
  }
  const maxAdvanceDate = new Date(Date.now() + MAX_ADVANCE_DAYS * 24 * 60 * 60 * 1000);
  if (start > maxAdvanceDate) {
    return `Bookings can only be scheduled up to ${MAX_ADVANCE_DAYS} days in advance.`;
  }
  return null;
}

/**
 * Real-Time Concurrency Overlap Check:
 * Requires authentication and checks if an instrument is bookable and free.
 */
export async function checkSlotAvailabilityAction(
  equipmentId: string,
  startTimeIso: string,
  endTimeIso: string,
  excludeBookingId?: string
) {
  try {
    const user = await requireAuth();
    const start = new Date(startTimeIso);
    const end = new Date(endTimeIso);

    const windowError = validateBookingWindow(start, end);
    if (windowError) {
      return { available: false, error: windowError };
    }

    const equipment = await db.equipment.findUnique({
      where: { id: equipmentId },
      select: { id: true, name: true, category: true, published: true, specifications: true },
    });

    if (!equipment || !equipment.published) {
      return { available: false, error: "Selected instrument is currently unavailable for booking." };
    }

    if (
      isChemicalItem(
        equipment.category,
        equipment.specifications as Record<string, unknown> | null
      )
    ) {
      return {
        available: false,
        error: "Chemicals and consumables cannot be reserved as time-slot instruments.",
      };
    }

    const conflictingBookings = await db.equipmentBooking.findMany({
      where: {
        equipmentId,
        id: excludeBookingId ? { not: excludeBookingId } : undefined,
        status: { in: [BookingStatus.CONFIRMED, BookingStatus.IN_PROGRESS] },
        startTime: { lt: end },
        endTime: { gt: start },
      },
      include: {
        studentProfile: {
          select: { user: { select: { name: true } } },
        },
        facultyProfile: {
          select: { user: { select: { name: true } } },
        },
        bookedByUser: {
          select: { name: true },
        },
      },
      orderBy: { startTime: "asc" },
      take: 1,
    });

    if (conflictingBookings.length > 0) {
      const conflict = conflictingBookings[0];
      const isPrivileged =
        user.role === Role.SUPER_ADMIN ||
        user.role === Role.EDITOR ||
        user.role === Role.FACULTY;
      const reserverName = isPrivileged
        ? conflict.studentProfile?.user.name ||
          conflict.facultyProfile?.user.name ||
          conflict.bookedByUser?.name ||
          "Lab Member"
        : "Another scholar";

      return {
        available: false,
        conflict: {
          startTime: conflict.startTime.toISOString(),
          endTime: conflict.endTime.toISOString(),
          reserverName,
          ...(isPrivileged ? { purpose: conflict.purpose } : { purpose: "Reserved session" }),
        },
      };
    }

    return { available: true };
  } catch (error: unknown) {
    return {
      available: false,
      error: formatActionError(error, "Failed to evaluate slot availability."),
    };
  }
}

/**
 * Instant Auto-Booking Engine:
 * Acquires a PostgreSQL row-level lock (FOR UPDATE) on the Equipment record inside
 * a transaction to prevent concurrent TOCTOU double-booking race conditions.
 */
export async function autoBookEquipmentAction(input: BookEquipmentInput) {
  try {
    const validated = bookEquipmentSchema.parse(input);
    const start = new Date(validated.startTime);
    const end = new Date(validated.endTime);

    const windowError = validateBookingWindow(start, end);
    if (windowError) {
      return { success: false, error: windowError };
    }

    const sessionUser = await requireAuth();

    let studentProfileId: string | null = null;
    let facultyProfileId: string | null = null;

    if (sessionUser.role === Role.STUDENT) {
      const { profile } = await requireActiveStudent();
      if (!profile) {
        return { success: false, error: "Active student profile required to book equipment." };
      }
      studentProfileId = profile.id;
    } else if (sessionUser.role === Role.FACULTY) {
      const fac = await db.facultyProfile.findUnique({
        where: { userId: sessionUser.id },
      });
      if (!fac || fac.status !== AccountStatus.ACTIVE) {
        return {
          success: false,
          error: "Active faculty supervisor profile required to book equipment.",
        };
      }
      facultyProfileId = fac.id;
    }

    let finalPurpose = validated.purpose.trim();
    if (validated.plannedConditions?.trim()) {
      finalPurpose += `\n[Conditions: ${validated.plannedConditions.trim()}]`;
    }

    let finalSamples = validated.samples?.trim() || null;
    if (validated.wasteNotes?.trim()) {
      finalSamples = finalSamples
        ? `${finalSamples} | Waste: ${validated.wasteNotes.trim()}`
        : `Waste: ${validated.wasteNotes.trim()}`;
    }

    // Atomically lock student quota (if student) then instrument row, verify availability & eligibility, then insert
    const booking = await db.$transaction(async (tx) => {
      if (studentProfileId) {
        await tx.$queryRaw`SELECT id FROM "StudentProfile" WHERE id = ${studentProfileId} FOR UPDATE`;
        const activeCount = await tx.equipmentBooking.count({
          where: {
            studentProfileId,
            status: { in: [BookingStatus.CONFIRMED, BookingStatus.IN_PROGRESS] },
            endTime: { gte: new Date() },
          },
        });
        if (activeCount >= MAX_ACTIVE_STUDENT_BOOKINGS) {
          throw new Error(
            `You already have ${MAX_ACTIVE_STUDENT_BOOKINGS} active upcoming bookings. Complete or cancel an existing reservation first.`
          );
        }
      }

      // Row-level serialization per instrument eliminates concurrent double-booking
      await tx.$queryRaw`SELECT id FROM "Equipment" WHERE id = ${validated.equipmentId} FOR UPDATE`;

      const equipment = await tx.equipment.findUnique({
        where: { id: validated.equipmentId },
        select: { id: true, name: true, category: true, published: true, specifications: true },
      });

      if (!equipment || !equipment.published) {
        throw new Error("Selected instrument is unavailable or offline.");
      }

      if (
        isChemicalItem(
          equipment.category,
          equipment.specifications as Record<string, unknown> | null
        )
      ) {
        throw new Error("Chemicals and consumables cannot be booked as time-slot instruments.");
      }

      const conflict = await tx.equipmentBooking.findFirst({
        where: {
          equipmentId: validated.equipmentId,
          status: { in: [BookingStatus.CONFIRMED, BookingStatus.IN_PROGRESS] },
          startTime: { lt: end },
          endTime: { gt: start },
        },
        include: {
          studentProfile: { select: { user: { select: { name: true } } } },
          facultyProfile: { select: { user: { select: { name: true } } } },
          bookedByUser: { select: { name: true } },
        },
      });

      if (conflict) {
        const startFormatted = formatLabTime(conflict.startTime);
        const endFormatted = formatLabTime(conflict.endTime);
        const isPrivileged =
          sessionUser.role === Role.SUPER_ADMIN ||
          sessionUser.role === Role.EDITOR ||
          sessionUser.role === Role.FACULTY;
        const holder = isPrivileged
          ? conflict.studentProfile?.user.name ||
            conflict.facultyProfile?.user.name ||
            conflict.bookedByUser?.name ||
            "another user"
          : "another scholar";
        throw new Error(
          `Slot Conflict! This instrument is already booked by ${holder} from ${startFormatted} to ${endFormatted} (BST). Please select a different time window.`
        );
      }

      return await tx.equipmentBooking.create({
        data: {
          equipmentId: validated.equipmentId,
          studentProfileId,
          facultyProfileId,
          bookedByUserId: sessionUser.id,
          startTime: start,
          endTime: end,
          purpose: finalPurpose,
          samples: finalSamples,
          status: BookingStatus.CONFIRMED,
        },
        include: {
          equipment: { select: { name: true, category: true } },
        },
      });
    });

    await db.auditLog.create({
      data: {
        userId: sessionUser.id,
        userName: sessionUser.name,
        userEmail: sessionUser.email,
        action: "CREATE",
        entity: "EquipmentBooking",
        entityId: booking.id,
        details: {
          equipmentName: booking.equipment.name,
          startTime: booking.startTime,
          endTime: booking.endTime,
          purpose: booking.purpose,
        },
      },
    });

    revalidatePath("/portal");
    revalidatePath("/portal/book");
    revalidatePath("/portal/history");
    revalidatePath("/admin/bookings");
    revalidatePath("/admin");
    revalidatePath("/faculty");

    return {
      success: true,
      message: `Reservation confirmed for ${booking.equipment.name}. Slot is officially locked in the lab schedule.`,
      booking,
    };
  } catch (error: unknown) {
    if (error instanceof Error && error.message.startsWith("Slot Conflict")) {
      return { success: false, error: error.message };
    }
    if (
      error instanceof Error &&
      (error.message.includes("unavailable") || error.message.includes("Chemicals"))
    ) {
      return { success: false, error: error.message };
    }
    return {
      success: false,
      error: formatActionError(error, "Failed to reserve equipment."),
    };
  }
}

/**
 * Live Floor Monitor (Admin / Editor / Faculty only):
 * Returns all experiments currently active in the lab right now (StartTime <= Now <= EndTime).
 */
export async function getActiveLabFloorActivity() {
  try {
    await requireRole([Role.SUPER_ADMIN, Role.EDITOR, Role.FACULTY]);
    const now = new Date();

    const activeSessions = await db.equipmentBooking.findMany({
      where: {
        status: { in: [BookingStatus.CONFIRMED, BookingStatus.IN_PROGRESS] },
        startTime: { lte: now },
        endTime: { gte: now },
      },
      select: {
        id: true,
        purpose: true,
        samples: true,
        startTime: true,
        endTime: true,
        equipment: { select: { id: true, name: true, category: true, imageUrl: true } },
        studentProfile: {
          select: {
            studentId: true,
            program: true,
            supervisorName: true,
            supervisor: { select: { user: { select: { name: true } } } },
            user: { select: { name: true, email: true } },
          },
        },
        facultyProfile: {
          select: {
            user: { select: { name: true, email: true } },
          },
        },
        bookedByUser: {
          select: { name: true, email: true },
        },
      },
      orderBy: { endTime: "asc" },
      take: 100,
    });

    return activeSessions.map((s) => ({
      id: s.id,
      equipmentName: s.equipment.name,
      equipmentCategory: s.equipment.category,
      equipmentImageUrl: s.equipment.imageUrl,
      scholarName:
        s.studentProfile?.user.name ||
        s.facultyProfile?.user.name ||
        s.bookedByUser?.name ||
        "Lab Member",
      scholarEmail:
        s.studentProfile?.user.email ||
        s.facultyProfile?.user.email ||
        s.bookedByUser?.email ||
        "",
      studentId: s.studentProfile?.studentId || null,
      program: s.studentProfile?.program || null,
      supervisor:
        s.studentProfile?.supervisor?.user.name ||
        s.studentProfile?.supervisorName ||
        null,
      purpose: s.purpose,
      samples: s.samples,
      startTime: s.startTime.toISOString(),
      endTime: s.endTime.toISOString(),
      minutesRemaining: Math.max(
        0,
        Math.round((s.endTime.getTime() - now.getTime()) / (60 * 1000))
      ),
    }));
  } catch (error) {
    console.error("Error retrieving active floor sessions:", error);
    return [];
  }
}

/**
 * Master Timetable & Equipment Booking History Query (Admin / Editor only):
 * Uses Asia/Dhaka day boundaries, overlap filtering, and explicit field projection.
 */
export async function getMasterScheduleAction(options?: {
  date?: string;
  equipmentId?: string;
  status?: BookingStatus | "ALL";
  includeCancelled?: boolean;
}) {
  try {
    await requireRole([Role.SUPER_ADMIN, Role.EDITOR]);
    const where: Prisma.EquipmentBookingWhereInput = {};

    if (options?.status && options.status !== "ALL") {
      where.status = options.status;
    } else if (!options?.includeCancelled) {
      where.status = {
        in: [BookingStatus.CONFIRMED, BookingStatus.IN_PROGRESS, BookingStatus.COMPLETED],
      };
    }

    if (options?.equipmentId) {
      where.equipmentId = options.equipmentId;
    }

    if (options?.date && /^\d{4}-\d{2}-\d{2}$/.test(options.date)) {
      // Interpret calendar date in Bangladesh Standard Time (+06:00) and catch overlapping multi-day slots
      const startOfDay = new Date(`${options.date}T00:00:00.000+06:00`);
      const endOfDay = new Date(`${options.date}T23:59:59.999+06:00`);
      where.AND = [
        { startTime: { lte: endOfDay } },
        { endTime: { gte: startOfDay } },
      ];
    }

    const bookings = await db.equipmentBooking.findMany({
      where,
      select: {
        id: true,
        equipmentId: true,
        startTime: true,
        endTime: true,
        purpose: true,
        samples: true,
        status: true,
        adminNotes: true,
        createdAt: true,
        equipment: { select: { id: true, name: true, category: true, imageUrl: true } },
        studentProfile: {
          select: {
            id: true,
            studentId: true,
            program: true,
            department: true,
            phone: true,
            supervisorName: true,
            user: { select: { name: true, email: true } },
            supervisor: {
              select: {
                user: { select: { name: true } },
              },
            },
          },
        },
        facultyProfile: {
          select: {
            id: true,
            designation: true,
            department: true,
            user: { select: { name: true, email: true } },
          },
        },
        bookedByUser: {
          select: { name: true, email: true, role: true },
        },
        experimentLog: {
          select: {
            id: true,
            title: true,
            protocolSummary: true,
            observations: true,
            actualHoursUsed: true,
            dateConducted: true,
            verifiedBy: true,
            verifiedAt: true,
            faculty: {
              select: {
                user: { select: { name: true } },
              },
            },
          },
        },
      },
      orderBy: { startTime: "desc" },
      take: 250,
    });

    return { success: true, bookings };
  } catch (error: unknown) {
    return {
      success: false,
      error: formatActionError(error, "Failed to fetch master schedule."),
    };
  }
}

/**
 * Post-Session Run Log Update:
 * Saves experiment logs cleanly for students, faculty, and admins without fabricating profiles,
 * locks supervisor-verified logs, preserves historical run date, and avoids duplicate cleanup notes.
 */
const postRunLogSchema = z.object({
  bookingId: z.string().min(1, "Booking ID is required").max(64),
  title: z.string().trim().min(3, "Experiment / run title is required").max(250),
  protocolSummary: z
    .string()
    .trim()
    .min(10, "Please summarize the laboratory protocol executed")
    .max(10000),
  observations: z.string().max(10000).optional(),
  actualHoursUsed: z
    .number()
    .min(0.05, "Please enter valid hours used")
    .max(24, "Single run duration cannot exceed 24 hours"),
  cleanupNotes: z.string().max(2000).optional(),
});

export type PostRunLogInput = z.infer<typeof postRunLogSchema>;

const CLEANUP_MARKER = "[Post-Run Maintenance & Cleanup]:";

export async function updateBookingPostRunLogAction(input: PostRunLogInput) {
  try {
    const user = await requireAuth();
    const validated = postRunLogSchema.parse(input);

    const booking = await db.equipmentBooking.findUnique({
      where: { id: validated.bookingId },
      include: {
        equipment: { select: { id: true, name: true } },
        studentProfile: true,
        facultyProfile: true,
        experimentLog: true,
      },
    });

    if (!booking) {
      return { success: false, error: "Booking record not found." };
    }

    if (booking.status === BookingStatus.CANCELLED) {
      return { success: false, error: "Cannot record an experiment log on a cancelled booking." };
    }

    const isStudentAuthor = booking.studentProfile?.userId === user.id;
    const isFacultyAuthor = booking.facultyProfile?.userId === user.id;
    const isBooker = booking.bookedByUserId === user.id;
    const isAdmin = user.role === Role.SUPER_ADMIN || user.role === Role.EDITOR;

    if (!isStudentAuthor && !isFacultyAuthor && !isBooker && !isAdmin) {
      return { success: false, error: "You are not authorized to update this session log." };
    }

    // Prevent logging for sessions that haven't started yet (non-admins)
    if (!isAdmin && booking.startTime > new Date(Date.now() + 5 * 60 * 1000)) {
      return {
        success: false,
        error: "Post-run logs can only be submitted once the scheduled session has started.",
      };
    }

    // Lock supervisor-verified logs against post-verification tampering by non-admins
    if (booking.experimentLog?.verifiedAt && !isAdmin) {
      return {
        success: false,
        error:
          "This experiment log has already been verified and signed off by a supervisor and cannot be modified.",
      };
    }

    // Avoid duplicating cleanup notes on repeat edits
    const rawObs = (validated.observations || "").trim();
    const cleanedObs = validated.cleanupNotes?.trim()
      ? rawObs
          .replace(new RegExp(`\\n*${CLEANUP_MARKER.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}[\\s\\S]*$`), "")
          .trim()
      : rawObs;

    let fullObservations = cleanedObs;
    if (validated.cleanupNotes?.trim()) {
      fullObservations = fullObservations
        ? `${fullObservations}\n\n${CLEANUP_MARKER} ${validated.cleanupNotes.trim()}`
        : `${CLEANUP_MARKER} ${validated.cleanupNotes.trim()}`;
    }

    const { experimentLog, updatedBooking } = await db.$transaction(async (tx) => {
      let savedLog;
      if (booking.experimentLog) {
        savedLog = await tx.experimentLog.update({
          where: { id: booking.experimentLog.id },
          data: {
            title: validated.title,
            protocolSummary: validated.protocolSummary,
            observations: fullObservations || null,
            actualHoursUsed: validated.actualHoursUsed,
            // Preserve the actual session date instead of overwriting with edit time
            dateConducted: booking.experimentLog.dateConducted || booking.startTime,
          },
        });
      } else {
        savedLog = await tx.experimentLog.create({
          data: {
            studentProfileId: booking.studentProfileId || null,
            loggedByFacultyId: booking.facultyProfileId || null,
            loggedByUserId: user.id,
            bookingId: booking.id,
            equipmentId: booking.equipmentId,
            title: validated.title,
            protocolSummary: validated.protocolSummary,
            observations: fullObservations || null,
            actualHoursUsed: validated.actualHoursUsed,
            dateConducted: booking.startTime,
          },
        });
      }

      const nextBooking = await tx.equipmentBooking.update({
        where: { id: booking.id },
        data: { status: BookingStatus.COMPLETED },
      });

      return { experimentLog: savedLog, updatedBooking: nextBooking };
    });

    await db.auditLog.create({
      data: {
        userId: user.id,
        userName: user.name,
        userEmail: user.email,
        action: "UPDATE",
        entity: "EquipmentBooking",
        entityId: booking.id,
        details: {
          action: "POST_RUN_LOG_SUBMITTED",
          title: validated.title,
          actualHoursUsed: validated.actualHoursUsed,
          instrumentName: booking.equipment.name,
        },
      },
    });

    revalidatePath("/portal");
    revalidatePath("/portal/book");
    revalidatePath("/portal/history");
    revalidatePath("/admin/bookings");
    revalidatePath("/admin");
    revalidatePath("/faculty");
    revalidatePath("/faculty/activity");

    return {
      success: true,
      message:
        "Post-slot experiment run log saved successfully and recorded in your research dossier.",
      booking: updatedBooking,
      experimentLog,
    };
  } catch (error: unknown) {
    return {
      success: false,
      error: formatActionError(error, "Failed to record post-run log."),
    };
  }
}

const updateBookingAdminSchema = z.object({
  bookingId: z.string().min(1).max(64),
  status: z.nativeEnum(BookingStatus),
  adminNotes: z.string().max(2000).optional(),
});

/**
 * Admin: Update booking status & administrative notes with state-machine & overlap protection.
 */
export async function updateBookingAdminAction(input: {
  bookingId: string;
  status: BookingStatus;
  adminNotes?: string;
}) {
  try {
    const user = await requireRole([Role.SUPER_ADMIN, Role.EDITOR]);
    const validated = updateBookingAdminSchema.parse(input);

    const updated = await db.$transaction(async (tx) => {
      const existing = await tx.equipmentBooking.findUnique({
        where: { id: validated.bookingId },
        include: { experimentLog: { select: { id: true } } },
      });
      if (!existing) {
        throw new Error("Booking record not found.");
      }

      if (validated.status === BookingStatus.CANCELLED && existing.experimentLog) {
        throw new Error(
          "Cannot cancel a booking that already has a recorded experiment log attached."
        );
      }

      // If reactivating a cancelled or completed booking, lock equipment and ensure no overlap
      if (
        (existing.status === BookingStatus.CANCELLED ||
          existing.status === BookingStatus.COMPLETED) &&
        (validated.status === BookingStatus.CONFIRMED ||
          validated.status === BookingStatus.IN_PROGRESS)
      ) {
        await tx.$queryRaw`SELECT id FROM "Equipment" WHERE id = ${existing.equipmentId} FOR UPDATE`;
        const overlap = await tx.equipmentBooking.findFirst({
          where: {
            equipmentId: existing.equipmentId,
            id: { not: existing.id },
            status: { in: [BookingStatus.CONFIRMED, BookingStatus.IN_PROGRESS] },
            startTime: { lt: existing.endTime },
            endTime: { gt: existing.startTime },
          },
        });
        if (overlap) {
          throw new Error(
            "Cannot reactivate booking because another active reservation now occupies this slot."
          );
        }
      }

      return await tx.equipmentBooking.update({
        where: { id: validated.bookingId },
        data: {
          status: validated.status,
          adminNotes:
            validated.adminNotes !== undefined ? validated.adminNotes.trim() || null : undefined,
        },
      });
    });

    await db.auditLog.create({
      data: {
        userId: user.id,
        userName: user.name,
        userEmail: user.email,
        action: "UPDATE",
        entity: "EquipmentBooking",
        entityId: validated.bookingId,
        details: {
          status: validated.status,
          adminNotes: validated.adminNotes,
        },
      },
    });

    revalidatePath("/portal");
    revalidatePath("/portal/book");
    revalidatePath("/portal/history");
    revalidatePath("/admin/bookings");
    revalidatePath("/admin");
    revalidatePath("/faculty");

    return { success: true, message: "Booking record updated.", booking: updated };
  } catch (error: unknown) {
    if (error instanceof Error && error.message.startsWith("Cannot reactivate")) {
      return { success: false, error: error.message };
    }
    return {
      success: false,
      error: formatActionError(error, "Failed to update booking."),
    };
  }
}

/**
 * Cancel an upcoming booking with state-machine guards and audit logging.
 */
export async function cancelBookingAction(bookingId: string) {
  try {
    const user = await requireAuth();

    const booking = await db.equipmentBooking.findUnique({
      where: { id: bookingId },
      include: {
        equipment: { select: { name: true } },
        studentProfile: true,
        facultyProfile: true,
      },
    });

    if (!booking) {
      return { success: false, error: "Booking record not found." };
    }

    const isStudentAuthor = booking.studentProfile?.userId === user.id;
    const isFacultyAuthor = booking.facultyProfile?.userId === user.id;
    const isBooker = booking.bookedByUserId === user.id;
    const isAdmin = user.role === Role.SUPER_ADMIN || user.role === Role.EDITOR;

    if (!isStudentAuthor && !isFacultyAuthor && !isBooker && !isAdmin) {
      return { success: false, error: "You are not authorized to cancel this reservation." };
    }

    if (booking.status === BookingStatus.COMPLETED) {
      return {
        success: false,
        error: "Completed bookings with lab history cannot be cancelled.",
      };
    }

    if (booking.status === BookingStatus.CANCELLED) {
      return { success: false, error: "This booking is already cancelled." };
    }

    if (!isAdmin && booking.endTime < new Date()) {
      return {
        success: false,
        error: "Past booking windows cannot be cancelled. Please submit a post-run log or contact lab staff.",
      };
    }

    const updated = await db.equipmentBooking.update({
      where: { id: bookingId },
      data: { status: BookingStatus.CANCELLED },
    });

    await db.auditLog.create({
      data: {
        userId: user.id,
        userName: user.name,
        userEmail: user.email,
        action: "UPDATE",
        entity: "EquipmentBooking",
        entityId: bookingId,
        details: {
          action: "CANCEL_BOOKING",
          equipmentName: booking.equipment.name,
          previousStatus: booking.status,
        },
      },
    });

    revalidatePath("/portal");
    revalidatePath("/portal/book");
    revalidatePath("/portal/history");
    revalidatePath("/admin/bookings");
    revalidatePath("/admin");
    revalidatePath("/faculty");

    return { success: true, message: "Booking has been cancelled.", booking: updated };
  } catch (error: unknown) {
    return {
      success: false,
      error: formatActionError(error, "Failed to cancel booking."),
    };
  }
}
