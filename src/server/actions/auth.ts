"use server";

import { auth, signIn, signOut } from "@/lib/auth";
import { AuthError as NextAuthError } from "next-auth";
import { requireAuth } from "@/lib/auth-guard";
import { formatActionError } from "@/lib/action-error";
import { loginSchema } from "@/server/validators/schemas";
import { db } from "@/lib/db";
import bcrypt from "bcryptjs";
import { AuditAction } from "@prisma/client";

export async function loginAction(formData: { email: string; password: string }) {
  try {
    const validated = loginSchema.parse(formData);
    const email = validated.email.toLowerCase().trim();

    await signIn("credentials", {
      email,
      password: validated.password,
      redirect: false,
    });

    const user = await db.user.findUnique({
      where: { email },
      select: { role: true },
    });

    const destination =
      user?.role === "SUPER_ADMIN" || user?.role === "EDITOR"
        ? "/admin"
        : user?.role === "FACULTY"
        ? "/faculty"
        : "/portal";

    return { success: true, destination, role: user?.role };
  } catch (error) {
    if (error instanceof NextAuthError) {
      const causeMsg = (error as { cause?: { err?: { message?: string } } })?.cause?.err?.message;
      if (causeMsg && causeMsg.startsWith("Your account has been suspended")) {
        return { success: false, error: causeMsg };
      }
      // Return uniform error message for credential & lockout failures to prevent user enumeration
      return {
        success: false,
        error: "Invalid email or password, or account temporarily locked.",
      };
    }

    if ((error as { digest?: string })?.digest?.startsWith("NEXT_REDIRECT")) {
      throw error;
    }

    return {
      success: false,
      error: formatActionError(error, "Authentication error occurred."),
    };
  }
}

export async function logoutAction() {
  try {
    const session = await auth();
    if (session?.user?.id) {
      await db.auditLog.create({
        data: {
          userId: session.user.id,
          userName: session.user.name || undefined,
          userEmail: session.user.email || undefined,
          action: AuditAction.LOGIN,
          entity: "User",
          entityId: session.user.id,
          details: { event: "LOGOUT" },
        },
      });
    }
  } catch {
    // Do not block sign-out if audit logging fails
  }
  await signOut({ redirect: false });
  return { success: true };
}

export async function changePasswordAction(input: {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}) {
  try {
    const sessionUser = await requireAuth();

    if (!input.currentPassword || !input.newPassword || !input.confirmPassword) {
      return { success: false, error: "All password fields are required." };
    }

    if (input.newPassword !== input.confirmPassword) {
      return { success: false, error: "New password and confirmation do not match." };
    }

    if (input.newPassword.length < 8) {
      return { success: false, error: "New password must be at least 8 characters long." };
    }

    if (Buffer.byteLength(input.newPassword, "utf8") > 72) {
      return { success: false, error: "New password cannot exceed 72 characters." };
    }

    const user = await db.user.findUnique({
      where: { id: sessionUser.id },
    });

    if (!user) {
      return { success: false, error: "User account not found." };
    }

    const isCurrentValid = await bcrypt.compare(input.currentPassword, user.passwordHash);
    if (!isCurrentValid) {
      return { success: false, error: "Current password is incorrect." };
    }

    const isSamePassword = await bcrypt.compare(input.newPassword, user.passwordHash);
    if (isSamePassword) {
      return { success: false, error: "New password cannot be identical to the current password." };
    }

    const newHash = await bcrypt.hash(input.newPassword, 12);

    // Increment tokenVersion to immediately revoke all previously issued 7-day JWT sessions
    await db.user.update({
      where: { id: user.id },
      data: {
        passwordHash: newHash,
        tokenVersion: { increment: 1 },
      },
    });

    await db.auditLog.create({
      data: {
        userId: user.id,
        userName: user.name,
        userEmail: user.email,
        action: AuditAction.UPDATE,
        entity: "User",
        entityId: user.id,
        details: { action: "password_changed", sessionsRevoked: true },
      },
    });

    // Clear current session cookie so the user signs back in cleanly with the new tokenVersion
    await signOut({ redirect: false });

    return { success: true, reauthRequired: true };
  } catch (error) {
    return {
      success: false,
      error: formatActionError(error, "Failed to change password."),
    };
  }
}
