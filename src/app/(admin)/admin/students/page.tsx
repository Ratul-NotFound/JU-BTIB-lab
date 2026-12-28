import * as React from "react";
import { Metadata } from "next";
import { requireAdminPage } from "@/lib/auth-guard";
import { Role } from "@prisma/client";
import { getStudentsListAction } from "@/server/actions/student";
import { StudentsAdminClient } from "./students-admin-client";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export const metadata: Metadata = {
  title: "Student Scholars & Approval Queue | Admin Console",
  description: "Review academic scholar registrations and manage laboratory permissions.",
};

export default async function AdminStudentsPage() {
  await requireAdminPage([Role.SUPER_ADMIN]);

  const res = await getStudentsListAction().catch((err) => {
    console.error("Error fetching students list:", err);
    return { success: false, students: [] };
  });

  type StudentsProps = React.ComponentProps<typeof StudentsAdminClient>;
  return (
    <StudentsAdminClient
      initialStudents={(res.students || []) as unknown as StudentsProps["initialStudents"]}
    />
  );
}
