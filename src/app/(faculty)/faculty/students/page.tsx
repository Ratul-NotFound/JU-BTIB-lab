import * as React from "react";
import { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthError, requireFacultyOrAdmin } from "@/lib/auth-guard";
import { db } from "@/lib/db";
import { Role } from "@prisma/client";
import { FacultyStudentsClient } from "./students-client";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export const metadata: Metadata = {
  title: "Supervised Scholars",
  description: "Directory of research scholars, thesis progress, and verification controls.",
};

export default async function FacultyStudentsPage() {
  let user;
  let facultyProfile;
  try {
    const res = await requireFacultyOrAdmin();
    user = res.user;
    facultyProfile = res.facultyProfile;
  } catch (err) {
    if (err instanceof AuthError && err.statusCode === 403) {
      redirect("/portal");
    }
    redirect("/login");
  }

  // Strictly scope FACULTY users to their own supervisees (never fall through to department-wide `{}`)
  const students =
    user.role === Role.FACULTY && !facultyProfile
      ? []
      : await db.studentProfile.findMany({
          where:
            user.role === Role.FACULTY && facultyProfile
              ? { supervisorId: facultyProfile.id }
              : {},
          include: {
            user: { select: { name: true, email: true } },
            workLogs: { select: { actualHoursUsed: true, verifiedAt: true } },
          },
          orderBy: { createdAt: "desc" },
          take: 250,
        });

  type ScholarsProps = React.ComponentProps<typeof FacultyStudentsClient>;

  return (
    <FacultyStudentsClient
      students={students as unknown as ScholarsProps["students"]}
    />
  );
}
