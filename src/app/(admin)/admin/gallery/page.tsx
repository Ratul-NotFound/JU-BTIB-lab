import * as React from "react";
import { Metadata } from "next";
import { requireAdminPage } from "@/lib/auth-guard";
import { Role } from "@prisma/client";
import { getGalleryAlbums } from "@/server/queries/gallery";
import { GalleryAdminClient } from "./gallery-client";

export const metadata: Metadata = {
  title: "Photo Gallery Manager",
};

export const dynamic = "force-dynamic";

export default async function AdminGalleryPage() {
  await requireAdminPage([Role.SUPER_ADMIN, Role.EDITOR]);
  const albums = await getGalleryAlbums(true);

  return <GalleryAdminClient initialAlbums={albums} />;
}
