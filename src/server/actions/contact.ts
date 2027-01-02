"use server";

import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth-guard";
import { contactMessageSchema, type ContactMessageInput } from "@/server/validators/schemas";
import { invalidateCache, CACHE_TAGS } from "@/server/cache";
import { formatActionError } from "@/lib/action-error";
import { Role, MessageStatus } from "@prisma/client";
import { headers } from "next/headers";
import crypto from "crypto";
import { z } from "zod";

export async function submitContactMessage(input: ContactMessageInput) {
  try {
    // Silent honeypot trap BEFORE validation so bots receive a silent 200 without DB writes
    if (input && typeof input.honeypot === "string" && input.honeypot.trim().length > 0) {
      return { success: true as const };
    }

    const validated = contactMessageSchema.parse(input);

    // Extract client IP from trusted proxy headers and compute keyed HMAC-SHA256 hash
    const headersList = await headers();
    const cfIp = headersList.get("cf-connecting-ip");
    const realIp = headersList.get("x-real-ip");
    const forwardedFor = headersList.get("x-forwarded-for");
    const rawIp =
      cfIp?.trim() ||
      realIp?.trim() ||
      (forwardedFor ? forwardedFor.split(",")[0].trim() : null) ||
      `anon-${crypto.randomUUID()}`;

    const pepper = process.env.AUTH_SECRET || "btib-contact-ip-pepper";
    const ipHash = crypto.createHmac("sha256", pepper).update(rawIp).digest("hex");

    // Rate limit: max 5 messages in 1 hour per IP
    const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000);
    const recentMessagesCount = await db.contactMessage.count({
      where: {
        ipHash,
        createdAt: { gte: oneHourAgo },
      },
    });

    if (recentMessagesCount >= 5) {
      return {
        success: false as const,
        error:
          "Too many messages submitted from your connection. Please wait before trying again.",
      };
    }

    const message = await db.contactMessage.create({
      data: {
        name: validated.name,
        email: validated.email,
        subject: validated.subject,
        message: validated.message,
        ipHash,
        status: MessageStatus.NEW,
      },
    });

    invalidateCache(CACHE_TAGS.CONTACT);

    return { success: true as const, id: message.id };
  } catch (error) {
    return {
      success: false as const,
      error: formatActionError(
        error,
        "Failed to dispatch message. Please check the fields and try again."
      ),
    };
  }
}

export async function updateContactMessageStatus(id: string, status: MessageStatus) {
  try {
    const user = await requireRole([Role.SUPER_ADMIN, Role.EDITOR]);
    const validStatus = z.nativeEnum(MessageStatus).parse(status);

    const updated = await db.contactMessage.update({
      where: { id },
      data: { status: validStatus },
    });

    await db.auditLog.create({
      data: {
        userId: user.id,
        userName: user.name,
        userEmail: user.email,
        action: "UPDATE",
        entity: "ContactMessage",
        entityId: id,
        details: { status: validStatus },
      },
    });

    invalidateCache(CACHE_TAGS.CONTACT);

    return { success: true as const, data: updated };
  } catch (error) {
    return {
      success: false as const,
      error: formatActionError(error, "Failed to update inquiry status."),
    };
  }
}

export async function deleteContactMessage(id: string) {
  try {
    const user = await requireRole([Role.SUPER_ADMIN, Role.EDITOR]);

    await db.contactMessage.delete({
      where: { id },
    });

    await db.auditLog.create({
      data: {
        userId: user.id,
        userName: user.name,
        userEmail: user.email,
        action: "DELETE",
        entity: "ContactMessage",
        entityId: id,
      },
    });

    invalidateCache(CACHE_TAGS.CONTACT);

    return { success: true as const };
  } catch (error) {
    return {
      success: false as const,
      error: formatActionError(error, "Failed to delete inquiry."),
    };
  }
}
