import { authenticatedUser, changePassword } from "../../../auth-server";

function validPassword(password: string) {
  return (
    password.length >= 8 &&
    password.length <= 128 &&
    /[A-ZÁÉÍÓÚÂÊÔÃÕÇ]/.test(password) &&
    /[a-záéíóúâêôãõç]/.test(password) &&
    /[aeiouáéíóúâêôãõAEIOUÁÉÍÓÚÂÊÔÃÕ]/.test(password) &&
    /\d/.test(password) &&
    /[^A-Za-zÀ-ÖØ-öø-ÿ0-9]/.test(password)
  );
}

export async function POST(request: Request) {
  if (Number(request.headers.get("content-length") || 0) > 8_192) {
    return Response.json({ error: "Solicitação inválida." }, { status: 413 });
  }
  const currentUser = await authenticatedUser(request);
  if (!currentUser) {
    return Response.json({ error: "Sessão não autenticada." }, { status: 401 });
  }

  const payload = (await request.json().catch(() => ({}))) as {
    password?: string;
    confirmation?: string;
  };
  if (!payload || typeof payload.password !== "string" || typeof payload.confirmation !== "string") {
    return Response.json({ error: "Solicitação inválida." }, { status: 400 });
  }
  const password = payload.password;

  if (password !== (payload.confirmation ?? "")) {
    return Response.json(
      { error: "A confirmação não corresponde à nova senha." },
      { status: 400 },
    );
  }
  if (!validPassword(password)) {
    return Response.json(
      {
        error:
          "Use entre 8 e 128 caracteres, com maiúscula, minúscula, vogal, número e caractere especial.",
      },
      { status: 400 },
    );
  }

  const session = await changePassword(request, password);
  if (!session) return Response.json({ error: "Não foi possível renovar a sessão." }, { status: 500 });
  return Response.json({ user: session.user }, { headers: { "Set-Cookie": session.cookie } });
}
