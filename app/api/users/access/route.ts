import { createUserAccount, editUserAccount, resetUserPassword, updateUserAccess } from "../../../auth-server";

import { applicationRoles as userRoles, type ApplicationRole as UserRole } from "../../../user-role";

function errorResponse(result: { updated: boolean; error?: string } | null) {
  if (!result) return Response.json({ error: "Acesso não autorizado." }, { status: 403 });
  if (result.updated) return Response.json(result);
  const messages: Record<string, string> = {
    INVALID_DATA: "Informe nome, e-mail válido e perfil.",
    EMAIL_IN_USE: "Este e-mail já está vinculado a outro usuário.",
    NOT_FOUND: "Usuário não localizado no servidor.",
    INACTIVE_USER: "O usuário está inativo. Ative o cadastro antes de redefinir a senha.",
    RESET_NOT_APPLIED: "O banco não confirmou a nova senha. Nenhuma senha foi entregue; tente novamente.",
  };
  return Response.json({ error: messages[result.error ?? ""] ?? "Não foi possível salvar o usuário." }, { status: 400 });
}

function serverFailure(error: unknown, action: string) {
  if (error instanceof Error && error.message === "SUPABASE_ROLE_CONSTRAINT") {
    return Response.json(
      {
        error: "O banco ainda não está atualizado para este perfil. Execute supabase/MIGRACAO_PERFIL_MASTER_V47.sql no SQL Editor e repita o cadastro.",
        reference: "DB-08",
      },
      { status: 503 },
    );
  }
  if (error instanceof Error && error.message === "SUPABASE_PERMISSION_DENIED") {
    return Response.json(
      {
        error: "O Supabase não concedeu ao servidor acesso às tabelas de usuários. Execute supabase/MIGRACAO_GRANTS_SERVICE_ROLE_V32.sql no SQL Editor e tente novamente.",
        reference: "DB-07",
      },
      { status: 503 },
    );
  }
  const requestId = crypto.randomUUID();
  console.error(`Falha ao ${action} o usuário.`, { requestId, error });
  return Response.json(
    { error: `Não foi possível ${action} o usuário. Atualize a página e confira a lista antes de tentar novamente. Protocolo: ${requestId}` },
    { status: 500 },
  );
}

export async function POST(request: Request) {
  if (Number(request.headers.get("content-length") || 0) > 16_384) return Response.json({ error: "Solicitação muito extensa." }, { status: 413 });
  try {
    const payload = (await request.json().catch(() => ({}))) as {
      name?: string;
      email?: string;
      role?: UserRole;
    };
    if (!payload || typeof payload.name !== "string" || typeof payload.email !== "string" || !payload.name.trim() || !payload.email.trim() || !payload.role || !userRoles.includes(payload.role)) {
      return Response.json({ error: "Informe nome, e-mail e perfil." }, { status: 400 });
    }
    return errorResponse(await createUserAccount(request, {
      name: payload.name,
      email: payload.email,
      role: payload.role,
    }));
  } catch (error) {
    return serverFailure(error, "cadastrar");
  }
}

export async function PUT(request: Request) {
  if (Number(request.headers.get("content-length") || 0) > 16_384) return Response.json({ error: "Solicitação muito extensa." }, { status: 413 });
  try {
    const payload = (await request.json().catch(() => ({}))) as {
      originalEmail?: string;
      name?: string;
      email?: string;
      role?: UserRole;
    };
    if (!payload || typeof payload.originalEmail !== "string" || typeof payload.name !== "string" || typeof payload.email !== "string" || !payload.originalEmail.trim() || !payload.name.trim() || !payload.email.trim() || !payload.role || !userRoles.includes(payload.role)) {
      return Response.json({ error: "Informe os dados completos do usuário." }, { status: 400 });
    }
    return errorResponse(await editUserAccount(request, payload.originalEmail, {
      name: payload.name,
      email: payload.email,
      role: payload.role,
    }));
  } catch (error) {
    return serverFailure(error, "editar");
  }
}

export async function PATCH(request: Request) {
  if (Number(request.headers.get("content-length") || 0) > 16_384) return Response.json({ error: "Solicitação muito extensa." }, { status: 413 });
  try {
    const payload = (await request.json().catch(() => ({}))) as {
      email?: string;
      active?: boolean;
      role?: UserRole;
      resetPassword?: boolean;
    };
    if (!payload || typeof payload.email !== "string" || !payload.email.trim() || (payload.active !== undefined && typeof payload.active !== "boolean") || (payload.resetPassword !== undefined && typeof payload.resetPassword !== "boolean")) return Response.json({ error: "Usuário não informado." }, { status: 400 });
    if (payload.role !== undefined && !userRoles.includes(payload.role)) return Response.json({ error: "Perfil de acesso inválido." }, { status: 400 });
    if (payload.resetPassword) return errorResponse(await resetUserPassword(request, payload.email));
    const result = await updateUserAccess(request, payload.email, {
      active: payload.active,
      role: payload.role,
    });
    return errorResponse(result);
  } catch (error) {
    return serverFailure(error, "atualizar");
  }
}
