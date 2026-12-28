import { db } from "@/lib/db";
import { MessageStatus, Prisma } from "@prisma/client";
import { cache } from "react";

/**
 * Queries private ContactMessage records directly (never stored in global public unstable_cache).
 * Callers must enforce admin/editor authentication before invoking.
 */
export const getContactMessages = cache(async function getContactMessages(options?: {
  status?: MessageStatus;
  limit?: number;
}) {
  try {
    const where: Prisma.ContactMessageWhereInput = {};
    if (options?.status) {
      where.status = options.status;
    }

    return await db.contactMessage.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: options?.limit ?? 200,
    });
  } catch (error) {
    console.error("Error fetching contact messages:", error);
    return [];
  }
});
