/**
 * Validates that a mutating Route Handler request originates from the same origin
 * as the application host, mitigating cross-subdomain / cross-site CSRF on custom
 * `/api/*` endpoints.
 */
export function verifyRequestOrigin(req: Request): boolean {
  const origin = req.headers.get("origin");
  const referer = req.headers.get("referer");
  const host = req.headers.get("x-forwarded-host") || req.headers.get("host");

  const allowedOrigins = new Set<string>();

  if (process.env.AUTH_URL) {
    try {
      allowedOrigins.add(new URL(process.env.AUTH_URL).origin);
    } catch {
      // ignore invalid env
    }
  }
  if (process.env.NEXT_PUBLIC_APP_URL) {
    try {
      allowedOrigins.add(new URL(process.env.NEXT_PUBLIC_APP_URL).origin);
    } catch {
      // ignore invalid env
    }
  }
  if (host) {
    const proto = req.headers.get("x-forwarded-proto") || (host.startsWith("localhost") || host.startsWith("127.0.0.1") ? "http" : "https");
    allowedOrigins.add(`${proto}://${host}`);
    if (host.startsWith("localhost") || host.startsWith("127.0.0.1")) {
      allowedOrigins.add(`http://${host}`);
      allowedOrigins.add(`https://${host}`);
    }
  }

  if (origin) {
    return allowedOrigins.has(origin);
  }

  if (referer) {
    try {
      return allowedOrigins.has(new URL(referer).origin);
    } catch {
      return false;
    }
  }

  // Reject browser-less cross-site requests lacking both Origin and Referer in production
  return process.env.NODE_ENV !== "production";
}
