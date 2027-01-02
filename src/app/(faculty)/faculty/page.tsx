import * as React from "react";
import { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthError, requireFacultyOrAdmin } from "@/lib/auth-guard";
import { Role } from "@prisma/client";
import { getFacultyDashboardDataAction } from "@/server/actions/faculty";
import { getActivePortalNoticesAction } from "@/server/actions/notices";
import { FacultyDashboardClient } from "./faculty-dashboard-client";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export const metadata: Metadata = {
  title: "Faculty Dashboard | BTIB Laboratory",
  description: "Academic faculty supervision portal for scholar experiment logs and equipment reservations.",
};

export default async function FacultyDashboardPage() {
  let user: Awaited<ReturnType<typeof requireFacultyOrAdmin>>["user"];
  let facultyProfile: Awaited<ReturnType<typeof requireFacultyOrAdmin>>["facultyProfile"];
  try {
    const verified = await requireFacultyOrAdmin();
    user = verified.user;
    facultyProfile = verified.facultyProfile;
  } catch (err) {
    if (err instanceof AuthError && err.statusCode === 403) {
      redirect("/portal");
    }
    redirect("/login?expired=1");
  }

  // Fetch dashboard data and active notices in parallel
  const [dashboardRes, noticesRes] = await Promise.all([
    getFacultyDashboardDataAction(),
    getActivePortalNoticesAction(Role.FACULTY),
  ]);

  if (!dashboardRes.success || !dashboardRes.data) {
    return (
      <div className="p-8 text-center text-sm text-red-500">
        Failed to load faculty portal data. {dashboardRes.error}
      </div>
    );
  }

  const {
    totalStudentsCount,
    pendingStudentsCount,
    recentBookings,
    activeBookingsCount,
    pendingLogs,
    totalPendingLogsCount,
  } = dashboardRes.data;

  const notices = noticesRes.success && noticesRes.data ? noticesRes.data : [];

  type DashboardProps = React.ComponentProps<typeof FacultyDashboardClient>;

  return (
    <FacultyDashboardClient
      facultyName={user.name || "Faculty Member"}
      designation={facultyProfile?.designation || "Faculty Supervisor"}
      department={facultyProfile?.department || "Department of Biotechnology & Genetic Engineering"}
      stats={{
        studentsCount: totalStudentsCount,
        pendingStudentsCount,
        pendingLogsCount: totalPendingLogsCount,
        bookingsCount: activeBookingsCount,
      }}
      pendingLogs={pendingLogs as unknown as DashboardProps["pendingLogs"]}
      recentBookings={recentBookings as unknown as DashboardProps["recentBookings"]}
      notices={notices}
    />
  );
}
