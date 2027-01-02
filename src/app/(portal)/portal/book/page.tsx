import * as React from "react";
import { Metadata } from "next";
import { redirect } from "next/navigation";
import { requireAuth } from "@/lib/auth-guard";
import { BookEquipmentClient } from "./book-client";
import { AlertTriangle, Lock } from "lucide-react";
import Link from "next/link";
import { AccountStatus, Role } from "@prisma/client";
import { getPortalData } from "@/server/queries/portal";
import { getEquipmentList } from "@/server/queries/equipment";
import { isChemicalItem } from "@/lib/equipment-utils";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export const metadata: Metadata = {
  title: "Book Equipment",
  description: "Instant instrument booking with automated real-time conflict checking.",
};

export default async function BookEquipmentPage() {
  let verifiedUser;
  try {
    verifiedUser = await requireAuth();
  } catch {
    redirect("/login");
  }

  const [portalData, rawEquipment] = await Promise.all([
    getPortalData(verifiedUser.id),
    getEquipmentList(),
  ]);

  if (!portalData) {
    redirect("/login");
  }

  const profile = portalData.studentProfile;

  // Guard STUDENT with missing studentProfile or FACULTY with missing/inactive facultyProfile
  if (
    (portalData.user.role === Role.STUDENT && !profile) ||
    (portalData.user.role === Role.FACULTY &&
      (!portalData.facultyProfile || portalData.facultyProfile.status !== AccountStatus.ACTIVE))
  ) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-16 text-center space-y-6">
        <div className="w-16 h-16 rounded-md bg-amber-500/10 border border-amber-500/20 text-amber-500 flex items-center justify-center mx-auto">
          <AlertTriangle className="w-8 h-8" />
        </div>
        <div className="space-y-2">
          <h1 className="text-2xl font-bold font-sans text-[var(--text-primary)]">
            Active Lab Profile Required
          </h1>
          <p className="text-sm text-[var(--text-secondary)] max-w-md mx-auto">
            An active student or faculty profile is required to reserve laboratory equipment. Please contact the laboratory administration.
          </p>
        </div>
        <div>
          <Link
            href="/portal"
            className="inline-flex items-center justify-center px-5 py-2.5 rounded-md text-xs font-semibold bg-[var(--surface-raised)] border border-[var(--border)] text-[var(--text-primary)] hover:border-emerald-500/50 transition-all"
          >
            Return to Portal
          </Link>
        </div>
      </div>
    );
  }

  if (profile && profile.status === AccountStatus.PENDING_APPROVAL) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-16 text-center space-y-6">
        <div className="w-16 h-16 rounded-md bg-amber-500/10 border border-amber-500/20 text-amber-500 flex items-center justify-center mx-auto">
          <AlertTriangle className="w-8 h-8" />
        </div>
        <div className="space-y-2">
          <h1 className="text-2xl font-bold font-sans text-[var(--text-primary)]">
            Account Approval Pending
          </h1>
          <p className="text-sm text-[var(--text-secondary)] max-w-md mx-auto">
            Your scholar account is currently being reviewed by the lab administrator or your assigned faculty supervisor. Once approved, you will be able to book lab instruments.
          </p>
        </div>
        <div>
          <Link
            href="/portal"
            className="inline-flex items-center justify-center px-5 py-2.5 rounded-md text-xs font-semibold bg-[var(--surface-raised)] border border-[var(--border)] text-[var(--text-primary)] hover:border-emerald-500/50 transition-all"
          >
            Return to Scholar Portal
          </Link>
        </div>
      </div>
    );
  }

  if (
    profile &&
    (profile.status === AccountStatus.SUSPENDED || profile.status === AccountStatus.REJECTED)
  ) {
    const isRejected = profile.status === AccountStatus.REJECTED;
    return (
      <div className="max-w-4xl mx-auto px-4 py-16 text-center space-y-6">
        <div className="w-16 h-16 rounded-md bg-red-500/10 border border-red-500/20 text-red-500 flex items-center justify-center mx-auto">
          <Lock className="w-8 h-8" />
        </div>
        <div className="space-y-2">
          <h1 className="text-2xl font-bold font-sans text-[var(--text-primary)]">
            {isRejected ? "Registration Declined" : "Access Suspended"}
          </h1>
          <p className="text-sm text-[var(--text-secondary)] max-w-md mx-auto">
            {profile.rejectionReason ||
              "Your lab access privileges are currently restricted. Please contact your thesis supervisor or lab administration."}
          </p>
        </div>
        <div>
          <Link
            href="/portal"
            className="inline-flex items-center justify-center px-5 py-2.5 rounded-md text-xs font-semibold bg-[var(--surface-raised)] border border-[var(--border)] text-[var(--text-primary)] hover:border-emerald-500/50 transition-all"
          >
            Return to Scholar Portal
          </Link>
        </div>
      </div>
    );
  }

  // Exclude chemicals/reagents from instrument slot booking
  const bookableInstruments = rawEquipment.filter(
    (item) =>
      !isChemicalItem(item.category, item.specifications as Record<string, unknown> | null)
  );

  return (
    <div className="max-w-5xl mx-auto p-4 sm:p-6 lg:p-8 space-y-6">
      <BookEquipmentClient equipmentList={bookableInstruments} />
    </div>
  );
}
