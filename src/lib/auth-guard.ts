import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { AccountStatus, Role } from "@prisma/client";
import { redirect } from "next/navigation";

export class AuthError extends Error {
  constructor(message: string, public statusCode = 401) {
    super(message);
    this.name = "AuthError";
  }
}

async function resolveVerifiedUser() {
  const session = await auth();
  if (!session?.user?.id) {
    throw new AuthError("Authentication required to perform this action.", 401);
  }

  // Always resolve strictly by immutable user ID (never OR email)
  const dbUser = await db.user.findUnique({
    where: { id: session.user.id },
    include: {
      studentProfile: true,
      facultyProfile: true,
    },
  });

  if (!dbUser) {
    throw new AuthError("User account not found. Please log in again.", 401);
  }

  // Enforce immediate session revocation on password change, role change, or suspension
  if (
    typeof session.user.tokenVersion === "number" &&
    dbUser.tokenVersion !== session.user.tokenVersion
  ) {
    throw new AuthError("Your session has expired. Please sign in again.", 401);
  }

  // Enforce live suspension checks on EVERY authenticated request
  if (
    dbUser.studentProfile?.status === AccountStatus.SUSPENDED ||
    dbUser.facultyProfile?.status === AccountStatus.SUSPENDED
  ) {
    throw new AuthError(
      "Your account has been suspended. Please contact the laboratory administration.",
      403
    );
  }

  return { session, dbUser };
}

/**
 * Requires an authenticated, non-suspended user session with live DB verification.
 */
export async function requireAuth() {
  const { session, dbUser } = await resolveVerifiedUser();

  return {
    ...session.user,
    id: dbUser.id,
    name: dbUser.name,
    email: dbUser.email,
    role: dbUser.role,
    tokenVersion: dbUser.tokenVersion,
  };
}

/**
 * Requires a specific role verified live against PostgreSQL.
 */
export async function requireRole(allowedRoles: Role[] = [Role.SUPER_ADMIN, Role.EDITOR]) {
  const user = await requireAuth();

  if (!allowedRoles.includes(user.role)) {
    throw new AuthError("Insufficient permissions to perform this operation.", 403);
  }

  return user;
}

/**
 * Server Component page guard for admin routes (live DB check, redirects safely on failure).
 */
export async function requireAdminPage(
  allowedRoles: Role[] = [Role.SUPER_ADMIN, Role.EDITOR]
) {
  let verifiedUser: Awaited<ReturnType<typeof resolveVerifiedUser>>["dbUser"];
  try {
    const resolved = await resolveVerifiedUser();
    verifiedUser = resolved.dbUser;
  } catch (err) {
    if (err instanceof AuthError && err.statusCode === 403) {
      redirect("/login?expired=1");
    }
    redirect("/admin/login?expired=1");
  }

  if (!allowedRoles.includes(verifiedUser.role)) {
    if (verifiedUser.role === Role.EDITOR) {
      redirect("/admin");
    }
    if (verifiedUser.role === Role.FACULTY) {
      redirect("/faculty");
    }
    redirect("/portal");
  }

  return {
    id: verifiedUser.id,
    name: verifiedUser.name,
    email: verifiedUser.email,
    role: verifiedUser.role,
    tokenVersion: verifiedUser.tokenVersion,
  };
}

/**
 * Requires an active, verified student profile (or Admin/Editor actor without auto-creating fake profiles).
 */
export async function requireActiveStudent() {
  const { session, dbUser } = await resolveVerifiedUser();

  if (
    dbUser.role !== Role.STUDENT &&
    dbUser.role !== Role.SUPER_ADMIN &&
    dbUser.role !== Role.EDITOR
  ) {
    throw new AuthError("Student access required.", 403);
  }

  const user = {
    ...session.user,
    id: dbUser.id,
    name: dbUser.name,
    email: dbUser.email,
    role: dbUser.role,
    tokenVersion: dbUser.tokenVersion,
  };

  const profile = dbUser.studentProfile;

  // Admins/Editors may perform actions without fabricating fake student profiles
  if (user.role === Role.SUPER_ADMIN || user.role === Role.EDITOR) {
    return { user, profile };
  }

  if (!profile) {
    throw new AuthError("Student profile record not found.", 404);
  }

  if (profile.status !== AccountStatus.ACTIVE) {
    throw new AuthError(
      profile.status === AccountStatus.REJECTED
        ? "Your student registration was declined. Please contact the laboratory administration."
        : "Your student account is pending faculty or administrator approval. Once verified, equipment booking and logging will be unlocked.",
      403
    );
  }

  return { user, profile };
}

/**
 * Requires an ACTIVE Faculty supervisor or Super Admin account verified live against DB.
 */
export async function requireFacultyOrAdmin() {
  const { session, dbUser } = await resolveVerifiedUser();

  if (dbUser.role !== Role.FACULTY && dbUser.role !== Role.SUPER_ADMIN) {
    throw new AuthError("Faculty or administrator access required.", 403);
  }

  if (dbUser.role === Role.FACULTY) {
    if (!dbUser.facultyProfile || dbUser.facultyProfile.status !== AccountStatus.ACTIVE) {
      throw new AuthError(
        "Your faculty supervisor profile is not active. Please contact the laboratory administration.",
        403
      );
    }
  }

  const user = {
    ...session.user,
    id: dbUser.id,
    name: dbUser.name,
    email: dbUser.email,
    role: dbUser.role,
    tokenVersion: dbUser.tokenVersion,
  };

  return { user, facultyProfile: dbUser.facultyProfile };
}
