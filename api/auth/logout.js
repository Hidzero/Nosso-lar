import { clearSessionCookie } from "../../lib/auth.js";
import { json, methodNotAllowed } from "../../lib/api.js";

export default function handler(req, res) {
  if (req.method !== "POST") return methodNotAllowed(res, ["POST"]);
  clearSessionCookie(res);
  return json(res, 200, { ok: true });
}
