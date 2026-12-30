import { membersList } from "../../lib/auth.js";
import { json, methodNotAllowed, requireUser, withApiErrors } from "../../lib/api.js";

export default async function handler(req, res) {
  return withApiErrors(res, async () => {
    if (req.method !== "GET") return methodNotAllowed(res, ["GET"]);
    const user = requireUser(req, res);
    if (!user) return;
    return json(res, 200, { user: { ...user, members: membersList() } });
  });
}
