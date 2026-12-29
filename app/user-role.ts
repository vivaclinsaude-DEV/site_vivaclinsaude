export const applicationRoles = ["Master", "Administrador", "Gerente", "Usuário", "Profissional", "Marketing"] as const;
export type ApplicationRole = typeof applicationRoles[number];

export const isAdministrativeRole = (role: unknown) => role === "Master" || role === "Administrador";
