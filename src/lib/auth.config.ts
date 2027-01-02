import type { NextAuthConfig } from "next-auth";

export const Role = {
  SUPER_ADMIN: "SUPER_ADMIN",
  EDITOR: "EDITOR",
  FACULTY: "FACULTY",
  STUDENT: "STUDENT",
} as const;

export type Role = (typeof Role)[keyof typeof Role];

export const authConfig: NextAuthConfig = {
  trustHost: true,
  pages: {
    signIn: "/login",
  },
  callbacks: {
    authorized({ auth, request: { nextUrl } }) {
      const isLoggedIn = !!auth?.user;
      const userRole = auth?.user?.role as Role | undefined;
      const accountStatus = (auth?.user as { accountStatus?: string } | undefined)?.accountStatus;
      const pathname = nextUrl.pathname;

      const isOnAdmin = pathname.startsWith("/admin");
      const isOnFaculty = pathname.startsWith("/faculty");
      const isOnPortal = pathname.startsWith("/portal");
      const isOnLogin = pathname === "/login" || pathname === "/admin/login";

      // Block explicitly suspended tokens at edge middleware level
      if (isLoggedIn && accountStatus === "SUSPENDED" && (isOnAdmin || isOnFaculty || isOnPortal)) {
        return Response.redirect(new URL("/login", nextUrl));
      }

      // 1. Guard /admin routes (SUPER_ADMIN or EDITOR only)
      if (isOnAdmin && !pathname.startsWith("/admin/login")) {
        if (!isLoggedIn) return false;
        if (userRole === Role.SUPER_ADMIN || userRole === Role.EDITOR) return true;
        if (userRole === Role.FACULTY) return Response.redirect(new URL("/faculty", nextUrl));
        return Response.redirect(new URL("/portal", nextUrl));
      }

      // 2. Guard /faculty routes (FACULTY or SUPER_ADMIN only)
      if (isOnFaculty) {
        if (!isLoggedIn) return false;
        if (userRole === Role.FACULTY || userRole === Role.SUPER_ADMIN) return true;
        return Response.redirect(new URL("/portal", nextUrl));
      }

      // 3. Guard /portal routes (Logged in user)
      if (isOnPortal) {
        if (!isLoggedIn) return false;
        return true;
      }

      // 4. Redirect logged in users away from login pages to their respective dashboard
      // Skip redirect when explicitly sent here with ?expired=1 (revoked/suspended DB session) to avoid redirect loops
      if (
        isOnLogin &&
        isLoggedIn &&
        accountStatus !== "SUSPENDED" &&
        !nextUrl.searchParams.has("expired")
      ) {
        if (userRole === Role.SUPER_ADMIN || userRole === Role.EDITOR) {
          return Response.redirect(new URL("/admin", nextUrl));
        }
        if (userRole === Role.FACULTY) {
          return Response.redirect(new URL("/faculty", nextUrl));
        }
        return Response.redirect(new URL("/portal", nextUrl));
      }

      return true;
    },
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.role = (user.role as Role) || Role.STUDENT;
        token.accountStatus = user.accountStatus || "ACTIVE";
        token.profileId = user.profileId ?? null;
        token.tokenVersion = typeof user.tokenVersion === "number" ? user.tokenVersion : 0;
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.id as string;
        session.user.role = (token.role as Role) || Role.STUDENT;
        session.user.accountStatus = token.accountStatus as string | undefined;
        session.user.profileId = (token.profileId as string | null) ?? null;
        session.user.tokenVersion =
          typeof token.tokenVersion === "number" ? token.tokenVersion : 0;
      }
      return session;
    },
  },
  providers: [],
};
