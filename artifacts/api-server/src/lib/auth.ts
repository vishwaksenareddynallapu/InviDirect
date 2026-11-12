import { createHash, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import type { Request, RequestHandler } from "express";
import { AppUser, AuthSession, type Actor } from "./models";
import { mongoReady } from "./mongo";

export function sessionCookieName() { return process.env.NODE_ENV === "production" ? "__Host-invidirect_session" : "invidirect_session"; }
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const PASSWORD_MIN_LENGTH = 12;

export type AccountRole = Actor["role"];

function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export function hashPassword(password: string) {
  const salt = randomBytes(16).toString("hex");
  const derived = scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, stored: string) {
  const [salt, expected] = stored.split(":");
  if (!salt || !expected) return false;
  const actual = scryptSync(password, salt, 64).toString("hex");
  const a = Buffer.from(actual, "hex");
  const b = Buffer.from(expected, "hex");
  return a.length === b.length && timingSafeEqual(a, b);
}

export function validatePassword(password: unknown) {
  if (typeof password !== "string" || password.length < PASSWORD_MIN_LENGTH) {
    return `Password must be at least ${PASSWORD_MIN_LENGTH} characters.`;
  }
  if (password.length > 128) return "Password must be 128 characters or fewer.";
  return null;
}

export function normalizeEmail(value: unknown) {
  return typeof value === "string" ? value.trim().toLowerCase() : "";
}

export function validEmail(email: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.length <= 254;
}

function cookieOptions() {
  const production = process.env.NODE_ENV === "production";
  return {
    httpOnly: true,
    secure: production,
    sameSite: production ? "none" as const : "lax" as const,
    path: "/",
    maxAge: SESSION_TTL_MS,
  };
}

export async function createSession(user: { authId: string }) {
  const token = randomBytes(32).toString("base64url");
  await AuthSession.create({
    userId: user.authId,
    tokenHash: hashToken(token),
    expiresAt: new Date(Date.now() + SESSION_TTL_MS),
  });
  return token;
}

export function setSessionCookie(res: any, token: string) {
  res.cookie(sessionCookieName(), token, cookieOptions());
}

export function clearSessionCookie(res: any) {
  res.clearCookie(sessionCookieName(), { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: process.env.NODE_ENV === "production" ? "none" : "lax", path: "/" });
}

export async function destroySession(req: Request) {
  const token = req.cookies?.[sessionCookieName()];
  if (token) await AuthSession.deleteOne({ tokenHash: hashToken(token) });
}

async function resolveActor(req: Request) {
  const token = req.cookies?.[sessionCookieName()];
  if (!token) return null;
  const session = await AuthSession.findOne({ tokenHash: hashToken(token), expiresAt: { $gt: new Date() } }).lean();
  if (!session) return null;
  const user = await AppUser.findOne({ authId: session.userId }).lean();
  if (!user) return null;
  return { id: user.authId, email: user.email ?? null, name: user.name ?? null, role: user.role, factoryId: user.factoryId ?? null } satisfies Actor;
}

export const requireAppUser: RequestHandler = async (req, res, next) => {
  if (!mongoReady()) {
    res.status(503).json({ error: "MongoDB is not connected." });
    return;
  }
  try {
    const actor = await resolveActor(req);
    if (!actor) {
      res.status(401).json({ error: "Authentication required." });
      return;
    }
    res.locals.actor = actor;
    next();
  } catch (error) { next(error); }
};

export async function getAuthenticatedActor(req: Request) {
  return resolveActor(req);
}

export function requireRoles(...roles: AccountRole[]): RequestHandler {
  return (_req, res, next) => {
    const actor = res.locals.actor as Actor | undefined;
    if (!actor || !roles.includes(actor.role)) {
      res.status(403).json({ error: "Your account does not have permission for this action." });
      return;
    }
    next();
  };
}
