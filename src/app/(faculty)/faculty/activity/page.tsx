import * as React from "react";
import { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthError, requireFacultyOrAdmin } from "@/lib/auth-guard";
import { Role } from "@prisma/client";
import { traceDepartmentExperimentLogsAction } from "@/server/actions/experiment-log";
import { ActivityTracerClient } from "./activity-tracer-client";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export const metadata: Metadata = {
  title: "Activity Tracer & Sign-off",
  description: "Review and digitally verify student laboratory procedures and machine runtimes.",
};

export default async function FacultyActivityTracerPage() {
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

  const res =
    user.role === Role.FACULTY && !facultyProfile
      ? { success: true, logs: [] }
      : await traceDepartmentExperimentLogsAction(
          user.role === Role.FACULTY && facultyProfile
            ? { facultyId: facultyProfile.id }
            : undefined
        );

  type TracerProps = React.ComponentProps<typeof ActivityTracerClient>;

  return (
    <ActivityTracerClient
      logs={(res.logs || []) as unknown as TracerProps["logs"]}
      facultyName={user.name || "Faculty Supervisor"}
    />
  );
}
