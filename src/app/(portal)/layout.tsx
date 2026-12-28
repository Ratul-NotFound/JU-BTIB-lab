import * as React from "react";
import { Metadata } from "next";
import { redirect } from "next/navigation";
import { requireAuth } from "@/lib/auth-guard";
import { getPortalData } from "@/server/queries/portal";
import { PortalAppShell } from "@/components/portal/portal-app-shell";

export const metadata: Metadata = {
  title: "Research Portal",
  description: "Academic lab portal for students, scholars, and faculty supervisors at Jahangirnagar University.",
};

export default async function PortalLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  let verifiedUser;
  try {
    verifiedUser = await requireAuth();
  } catch {
    redirect("/login");
  }

  const portalData = await getPortalData(verifiedUser.id);

  if (!portalData) {
    redirect("/login");
  }

  return (
    <PortalAppShell
      user={portalData.user}
      studentProfile={portalData.studentProfile}
      facultyProfile={portalData.facultyProfile}
      stats={portalData.stats}
    >
      {children}
    </PortalAppShell>
  );
}
