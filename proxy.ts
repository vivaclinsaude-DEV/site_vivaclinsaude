import { NextResponse, type NextRequest } from "next/server";
import { requestBodyExceedsLimit, requestHasTrustedMutationOrigin } from "./app/request-security";

export function proxy(request: NextRequest) {
  if (!requestHasTrustedMutationOrigin(request, true)) {
    return NextResponse.json({ error: "Origem da requisição inválida." }, { status: 403 });
  }
  if (requestBodyExceedsLimit(request)) {
    return NextResponse.json({ error: "Solicitação muito extensa." }, { status: 413 });
  }
  return NextResponse.next();
}

export const config = { matcher: "/api/:path*" };
