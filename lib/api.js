import { getSessionUser } from "./auth.js";

export function json(res, status, body) {
  return res.status(status).json(body);
}

export function methodNotAllowed(res, allowed) {
  res.setHeader("Allow", allowed.join(", "));
  return json(res, 405, { error: "Método não permitido." });
}

export async function withApiErrors(res, operation) {
  try {
    await operation();
  } catch (error) {
    console.error("Erro na API:", error);
    if (error.message.startsWith("Configure ") || error.message.startsWith("Os e-mails") || error.message.startsWith("SESSION_SECRET")) {
      return json(res, 500, { error: "A configuração do app está incompleta. Confira as variáveis de ambiente no Vercel." });
    }
    return json(res, 500, { error: "Ocorreu um erro no servidor. Tente novamente em instantes." });
  }
}

export function requireUser(req, res) {
  const user = getSessionUser(req);
  if (!user) {
    json(res, 401, { error: "Faça login para continuar." });
    return null;
  }
  return user;
}

export function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}
