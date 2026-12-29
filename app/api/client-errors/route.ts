import { authenticatedUser } from "../../auth-server";

const textField = (value: unknown, maximum: number) =>
  typeof value === "string" ? value.slice(0, maximum) : "";

export async function POST(request: Request) {
  if (Number(request.headers.get("content-length") || 0) > 16_384) return Response.json({ error: "Solicitação muito extensa." }, { status: 413 });
  const user = await authenticatedUser(request);
  if (!user) return Response.json({ error: "Sessão não autenticada." }, { status: 401 });

  const body = await request.json().catch(() => null) as Record<string, unknown> | null;
  console.error("Falha de renderização no sistema Vivaclin.", {
    module: textField(body?.module, 120),
    message: textField(body?.message, 500),
    componentStack: textField(body?.componentStack, 2_000),
    role: user.role,
  });
  return Response.json({ recorded: true });
}
