const safeMethods = new Set(["GET", "HEAD", "OPTIONS"]);

export function requestHasTrustedMutationOrigin(request: Request, useRequestHost = false) {
  if (safeMethods.has(request.method.toUpperCase())) return true;
  const origin = request.headers.get("origin");
  if (!origin) return false;
  try {
    const source = new URL(origin);
    if (origin !== source.origin) return false;
    // Next can construct request.url from an internal listener hostname.
    // The browser origin must match the HTTP authority received by the app.
    const host = useRequestHost ? request.headers.get("host")?.toLowerCase() : undefined;
    if (!host) return source.origin === new URL(request.url).origin;
    const local = ["127.0.0.1", "localhost", "[::1]"].includes(source.hostname);
    return source.host === host && (source.protocol === "https:" || (local && source.protocol === "http:"));
  } catch {
    return false;
  }
}

export function requestBodyLimit(pathname: string) {
  if (["/api/admin/restore-backup", "/api/admin/clinical-relink"].includes(pathname)) return 4_050_000;
  if (pathname === "/api/clinic-state") return 2_100_000;
  if (pathname === "/api/patients/manage") return 262_144;
  if (["/api/public-booking", "/api/privacy-requests", "/api/patient-portal/register"].includes(pathname)) return 32_768;
  if (["/api/users/access", "/api/appointments/manage", "/api/client-errors"].includes(pathname)) return 16_384;
  if (["/api/auth/login", "/api/auth/change-password", "/api/auth/preview-access", "/api/patient-portal/login"].includes(pathname)) return 8_192;
  return 65_536;
}

export function requestBodyExceedsLimit(request: Request, pathname = new URL(request.url).pathname) {
  const header = request.headers.get("content-length");
  if (!header) return false;
  const contentLength = Number(header);
  return !Number.isSafeInteger(contentLength) || contentLength < 0 || contentLength > requestBodyLimit(pathname);
}
