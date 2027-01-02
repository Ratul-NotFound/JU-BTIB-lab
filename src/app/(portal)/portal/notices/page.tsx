import * as React from "react";
import { Metadata } from "next";
import { redirect } from "next/navigation";
import { requireAuth } from "@/lib/auth-guard";
import { getPortalData } from "@/server/queries/portal";
import { getActivePortalNoticesAction } from "@/server/actions/notices";
import { PortalNoticesClient } from "./portal-notices-client";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export const metadata: Metadata = {
  title: "Lab Notices & Announcements | Research Portal",
  description: "Official notices, laboratory safety alerts, equipment downtime schedules, and thesis deadlines.",
};

export default async function PortalNoticesPage() {
  let verifiedUser;
  try {
    verifiedUser = await requireAuth();
  } catch {
    redirect("/login?expired=1");
  }

  const portalData = await getPortalData(verifiedUser.id);

  if (!portalData) {
    redirect("/login?expired=1");
  }

  const res = await getActivePortalNoticesAction(portalData.user.role);
  const notices = res.success && res.data ? res.data : [];

  return <PortalNoticesClient notices={notices} userRole={portalData.user.role} />;
}
