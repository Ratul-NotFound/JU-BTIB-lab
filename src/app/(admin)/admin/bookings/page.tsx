import * as React from "react";
import { Metadata } from "next";
import { requireAdminPage } from "@/lib/auth-guard";
import { Role } from "@prisma/client";
import { getActiveLabFloorActivity, getMasterScheduleAction } from "@/server/actions/booking";
import { BookingsAdminClient } from "./bookings-admin-client";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export const metadata: Metadata = {
  title: "Equipment Bookings & Live Floor Monitor | Admin Console",
  description: "Live real-time floor monitoring and master equipment schedules.",
};

export default async function AdminBookingsPage() {
  await requireAdminPage([Role.SUPER_ADMIN, Role.EDITOR]);

  const [floorSessions, scheduleRes] = await Promise.all([
    getActiveLabFloorActivity().catch((err) => {
      console.error("Error fetching floor activity:", err);
      return [];
    }),
    getMasterScheduleAction({ includeCancelled: true }).catch((err) => {
      console.error("Error fetching master schedule:", err);
      return { success: false, bookings: [] };
    }),
  ]);

  return (
    <BookingsAdminClient
      initialFloor={floorSessions as unknown as React.ComponentProps<typeof BookingsAdminClient>["initialFloor"]}
      initialBookings={(scheduleRes.bookings || []) as unknown as React.ComponentProps<typeof BookingsAdminClient>["initialBookings"]}
    />
  );
}
