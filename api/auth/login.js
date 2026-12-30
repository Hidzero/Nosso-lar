import { findUser, membersList, setSessionCookie } from "../../lib/auth.js";
import { isRecord, json, methodNotAllowed, withApiErrors } from "../../lib/api.js";

export default async function handler(req, res) {
  return withApiErrors(res, async () => {
    if (req.method !== "POST") return methodNotAllowed(res, ["POST"]);
    if (!isRecord(req.body) || typeof req.body.email !== "string" || typeof req.body.password !== "string") {
      return json(res, 400, { error: "Informe seu e-mail e sua senha." });
    }

    const user = findUser(req.body.email, req.body.password);
    if (!user) return json(res, 401, { error: "E-mail ou senha incorretos." });
    setSessionCookie(res, user);
    return json(res, 200, { user: { id: user.id, name: user.name, members: membersList() } });
  });
}
