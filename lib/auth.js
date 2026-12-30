import { createHmac, timingSafeEqual } from "node:crypto";

const SESSION_DURATION_SECONDS = 60 * 60 * 24 * 14;
const COOKIE_NAME = "nosso_lar_session";

function secureStringEqual(left, right) {
  const leftHash = createHmac("sha256", "comparison").update(left).digest();
  const rightHash = createHmac("sha256", "comparison").update(right).digest();
  return timingSafeEqual(leftHash, rightHash);
}

export function getUsers() {
  const users = [1, 2].map((number) => ({
    id: `user${number}`,
    name: process.env[`USER_${number}_NAME`],
    email: process.env[`USER_${number}_EMAIL`]?.trim().toLowerCase(),
    password: process.env[`USER_${number}_PASSWORD`],
  }));

  if (users.some((user) => !user.name || !user.email || !user.password)) {
    throw new Error("Configure USER_1_NAME/EMAIL/PASSWORD e USER_2_NAME/EMAIL/PASSWORD.");
  }
  if (users[0].email === users[1].email) {
    throw new Error("Os e-mails dos dois usuários precisam ser diferentes.");
  }
  return users;
}

function getSessionSecret() {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error("SESSION_SECRET precisa ter pelo menos 32 caracteres.");
  }
  return secret;
}

function sign(value) {
  return createHmac("sha256", getSessionSecret()).update(value).digest("base64url");
}

export function findUser(email, password) {
  const normalizedEmail = String(email || "").trim().toLowerCase();
  const candidatePassword = String(password || "");
  const user = getUsers().find((configuredUser) => configuredUser.email === normalizedEmail);
  if (!user || !secureStringEqual(user.password, candidatePassword)) return null;
  return { id: user.id, name: user.name, email: user.email };
}

export function setSessionCookie(res, user) {
  const payload = Buffer.from(JSON.stringify({
    id: user.id,
    name: user.name,
    email: user.email,
    exp: Math.floor(Date.now() / 1000) + SESSION_DURATION_SECONDS,
  })).toString("base64url");
  const token = `${payload}.${sign(payload)}`;
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  res.setHeader("Set-Cookie", `${COOKIE_NAME}=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${SESSION_DURATION_SECONDS}${secure}`);
}

export function clearSessionCookie(res) {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  res.setHeader("Set-Cookie", `${COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0${secure}`);
}

function getCookie(req, name) {
  const cookieHeader = req.headers.cookie || "";
  const cookie = cookieHeader.split(";").map((part) => part.trim()).find((part) => part.startsWith(`${name}=`));
  return cookie ? cookie.slice(name.length + 1) : null;
}

export function getSessionUser(req) {
  const token = getCookie(req, COOKIE_NAME);
  if (!token) return null;
  const [payload, signature, extra] = token.split(".");
  if (!payload || !signature || extra) return null;
  const expected = sign(payload);
  const expectedBuffer = Buffer.from(expected);
  const actualBuffer = Buffer.from(signature);
  if (expectedBuffer.length !== actualBuffer.length || !timingSafeEqual(expectedBuffer, actualBuffer)) return null;

  try {
    const session = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    const user = getUsers().find((configuredUser) => configuredUser.id === session.id && configuredUser.email === session.email);
    if (!user || typeof session.exp !== "number" || session.exp <= Math.floor(Date.now() / 1000)) return null;
    return { id: user.id, name: user.name, email: user.email };
  } catch (error) {
    if (error.message.startsWith("Configure ") || error.message.startsWith("Os e-mails")) throw error;
    return null;
  }
}

export function membersList() {
  return getUsers().map((user) => user.name);
}
