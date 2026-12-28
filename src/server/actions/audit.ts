"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth-guard";
import { formatActionError } from "@/lib/action-error";
import { Role, AuditAction } from "@prisma/client";
import { z } from "zod";

const retentionDaysSchema = z
  .number()
  .int()
  .min(90, "Audit logs must be retained for at least 90 days.")
  .max(3650, "Retention window cannot exceed 10 years.");

export async function pruneAuditLogsAction(olderThanDays = 90) {
  try {
    const user = await requireRole([Role.SUPER_ADMIN]);
    const validatedDays = retentionDaysSchema.parse(olderThanDays);

    const cutoffDate = new Date(Date.now() - validatedDays * 24 * 60 * 60 * 1000);

    const result = await db.auditLog.deleteMany({
      where: {
        timestamp: {
          lt: cutoffDate,
        },
      },
    });

    await db.auditLog.create({
      data: {
        userId: user.id,
        userName: user.name,
        userEmail: user.email,
        action: AuditAction.DELETE,
        entity: "AuditLog",
        details: {
          action: "prune_old_logs",
          deletedCount: result.count,
          cutoffDays: validatedDays,
        },
      },
    });

    revalidatePath("/admin/audit-logs");
    revalidatePath("/admin");

    return { success: true, count: result.count };
  } catch (error) {
    return {
      success: false,
      error: formatActionError(error, "Failed to prune audit logs."),
    };
  }
}
