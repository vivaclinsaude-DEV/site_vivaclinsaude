import { authenticatedUser } from "../../../auth-server";

export async function GET(request: Request) {
  const user = await authenticatedUser(request);
  if (!user) {
    return Response.json({ error: "Sessão não autenticada." }, { status: 401 });
  }
  return Response.json({ user });
}
