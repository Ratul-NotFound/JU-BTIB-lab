import * as React from "react";
import { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthError, requireFacultyOrAdmin } from "@/lib/auth-guard";
import { getPortalData } from "@/server/queries/portal";
import { PortalAppShell } from "@/components/portal/portal-app-shell";

export const metadata: Metadata = {
  title: "Faculty Supervisor Suite",
  description: "Academic faculty supervision portal for scholar experiment logs and equipment reservations.",
};

export default async function FacultyLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  let verifiedUser;
  try {
    const res = await requireFacultyOrAdmin();
    verifiedUser = res.user;
  } catch (err) {
    if (err instanceof AuthError && err.statusCode === 403) {
      redirect("/portal");
    }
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
      <div className="max-w-6xl mx-auto p-4 sm:p-6 lg:p-8 space-y-6 sm:space-y-8">
        {children}
      </div>
    </PortalAppShell>
  );
}
