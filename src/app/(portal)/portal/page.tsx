import * as React from "react";
import { Metadata } from "next";
import { redirect } from "next/navigation";
import { requireAuth } from "@/lib/auth-guard";
import { Role, AccountStatus } from "@prisma/client";
import { getPortalData } from "@/server/queries/portal";
import { getActivePortalNoticesAction } from "@/server/actions/notices";
import { ScholarDashboardClient } from "./scholar-dashboard-client";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export const metadata: Metadata = {
  title: "Student Research Portal | BTIB Laboratory",
  description: "Manage instrument bookings, view lab schedules, and log experimental research hours.",
};

export default async function StudentPortalPage() {
  let verifiedUser;
  try {
    verifiedUser = await requireAuth();
  } catch {
    redirect("/login?expired=1");
  }

  const [portalData, noticesRes] = await Promise.all([
    getPortalData(verifiedUser.id),
    getActivePortalNoticesAction(verifiedUser.role),
  ]);

  if (!portalData) {
    redirect("/login?expired=1");
  }

  // Redirect Faculty to their dedicated portal
  if (portalData.user.role === Role.FACULTY) {
    redirect("/faculty");
  }

  const profile = portalData.studentProfile;
  const isPending = profile?.status === AccountStatus.PENDING_APPROVAL;
  const isRejected = profile?.status === AccountStatus.REJECTED;
  const isSuspended = profile?.status === AccountStatus.SUSPENDED;
  const totalHours = portalData.stats.totalHours;
  const totalLogsCount = portalData.stats.totalLogsCount;
  const notices = noticesRes.success && noticesRes.data ? noticesRes.data : [];

  return (
    <ScholarDashboardClient
      userName={verifiedUser.name || portalData.user.name || "Scholar"}
      userEmail={verifiedUser.email || portalData.user.email || ""}
      profile={profile}
      isPending={isPending}
      isRejected={isRejected}
      isSuspended={isSuspended}
      totalHours={totalHours}
      totalLogsCount={totalLogsCount}
      bookings={portalData.userBookings || profile?.bookings || []}
      notices={notices}
    />
  );
}

