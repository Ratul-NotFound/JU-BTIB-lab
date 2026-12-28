import { Prisma } from "@prisma/client";
import { ZodError } from "zod";
import { AuthError } from "@/lib/auth-guard";

/**
 * Translates database, auth, and validation errors into safe, user-facing messages
 * without leaking raw internal stack/driver details.
 */
export function formatActionError(error: unknown, fallbackMessage = "Operation failed. Please try again."): string {
  if (error instanceof ZodError) {
    return error.errors[0]?.message || "Invalid input data.";
  }

  if (error instanceof AuthError) {
    return error.message;
  }

  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === "P2002") {
      const target = error.meta?.target as string[] | string | undefined;
      const targetStr = Array.isArray(target) ? target.join(", ") : String(target || "");

      if (targetStr.includes("slug")) {
        return "An item with this URL slug already exists. Please choose a slightly different name or customize the slug.";
      }
      if (targetStr.includes("email")) {
        return "An account with this email address already exists.";
      }
      if (targetStr.includes("doi")) {
        return "A publication with this DOI already exists in the catalog.";
      }
      if (targetStr.includes("bookingId")) {
        return "An experiment log has already been recorded for this booking.";
      }
      return "A duplicate entry already exists. Please ensure all unique fields are distinct.";
    }

    if (error.code === "P2025") {
      return "The requested record could not be found or has already been deleted.";
    }

    if (error.code === "P2003") {
      return "Cannot delete or update this item because it is referenced by other active records.";
    }
  }

  // Log raw unexpected internal error server-side only; never leak driver strings to clients
  if (error instanceof Error) {
    console.error("[ActionError]", error.message);
  }

  return fallbackMessage;
}
