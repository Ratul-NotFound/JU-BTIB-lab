import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { authConfig } from "@/lib/auth.config";
import { db } from "@/lib/db";
import bcrypt from "bcryptjs";

// Valid 60-char bcrypt cost-12 dummy hash used to prevent timing-based user enumeration
const DUMMY_BCRYPT_HASH =
  "$2a$12$R9h/cIPz0gi.URNNX3kh2OPST9/PgBkqquzi.Ss7KIUgO2t0jWMUW";

async function recordFailedAttempt(
  identifier: string,
  attempt: { failedCount: number; lockedUntil: Date | null; lastAttemptAt: Date } | null
) {
  const now = new Date();
  const isExpiredLock = Boolean(attempt?.lockedUntil && attempt.lockedUntil <= now);
  const isStaleWindow = Boolean(
    attempt && now.getTime() - attempt.lastAttemptAt.getTime() > 15 * 60 * 1000
  );
  const currentCount = isExpiredLock || isStaleWindow ? 1 : (attempt?.failedCount || 0) + 1;
  const shouldLock = currentCount >= 5;

  await db.loginAttempt.upsert({
    where: { identifier },
    update: {
      failedCount: currentCount,
      lockedUntil: shouldLock ? new Date(now.getTime() + 15 * 60 * 1000) : null,
      lastAttemptAt: now,
    },
    create: {
      identifier,
      failedCount: 1,
      lockedUntil: null,
      lastAttemptAt: now,
    },
  });

  if (shouldLock) {
    try {
      await db.auditLog.create({
        data: {
          userEmail: identifier,
          action: "LOGIN",
          entity: "LoginAttempt",
          details: { event: "ACCOUNT_LOCKED", failedCount: currentCount },
        },
      });
    } catch {
      // Non-critical audit write failure
    }
  }
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  providers: [
    Credentials({
      name: "Credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) {
          return null;
        }

        const email = String(credentials.email).toLowerCase().trim();
        const password = String(credentials.password);

        // Enforce bcrypt 72-byte ceiling and prevent oversized password DoS
        if (!email || password.length === 0 || Buffer.byteLength(password, "utf8") > 72) {
          return null;
        }

        const now = new Date();

        // Check DB-backed rate limiting identically for all emails
        const attempt = await db.loginAttempt.findUnique({
          where: { identifier: email },
        });

        if (attempt?.lockedUntil && attempt.lockedUntil > now) {
          throw new Error(
            "Account temporarily locked due to too many failed attempts. Try again later."
          );
        }

        const user = await db.user.findUnique({
          where: { email },
          include: {
            studentProfile: true,
            facultyProfile: true,
          },
        });

        if (!user) {
          // Run constant-time bcrypt comparison + identical lockout logic to prevent enumeration
          await bcrypt.compare(password, DUMMY_BCRYPT_HASH);
          await recordFailedAttempt(email, attempt);
          return null;
        }

        // Verify password BEFORE checking suspension so suspension status isn't exposed as an oracle
        const isValid = await bcrypt.compare(password, user.passwordHash);

        if (!isValid) {
          await recordFailedAttempt(email, attempt);
          return null;
        }

        if (
          user.studentProfile?.status === "SUSPENDED" ||
          user.facultyProfile?.status === "SUSPENDED"
        ) {
          throw new Error(
            "Your account has been suspended. Please contact the laboratory administration."
          );
        }

        // Reset failed login attempts on successful login (deleteMany avoids P2025 race)
        if (attempt) {
          await db.loginAttempt.deleteMany({
            where: { identifier: email },
          });
        }

        // Record audit log for login
        await db.auditLog.create({
          data: {
            userId: user.id,
            userName: user.name,
            userEmail: user.email,
            action: "LOGIN",
            entity: "User",
            entityId: user.id,
            details: { email: user.email, role: user.role },
          },
        });

        const accountStatus =
          user.studentProfile?.status || user.facultyProfile?.status || "ACTIVE";
        const profileId =
          user.studentProfile?.id || user.facultyProfile?.id || null;

        return {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
          accountStatus,
          profileId,
          tokenVersion: user.tokenVersion,
        };
      },
    }),
  ],
  session: {
    strategy: "jwt",
    maxAge: 7 * 24 * 60 * 60, // 7 days
  },
  secret: process.env.AUTH_SECRET,
});
