import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import bcrypt from "bcryptjs";
import { db } from "./db";
import { can, homeFor, type Module, type Role } from "./perms";

const secret = () => new TextEncoder().encode(process.env.AUTH_SECRET ?? "");
const COOKIE = "rf_session";

export type Session = { userId: string; restaurantId: string; role: Role; name: string; email: string };

export const hashPassword = (p: string) => bcrypt.hash(p, 10);
export const verifyPassword = (p: string, h: string) => bcrypt.compare(p, h);

export async function createSession(s: Session) {
  if (!process.env.AUTH_SECRET || process.env.AUTH_SECRET.length < 32) throw new Error("AUTH_SECRET must be set (32+ chars)");
  const token = await new SignJWT({ ...s }).setProtectedHeader({ alg: "HS256" }).setExpirationTime("7d").sign(secret());
  (await cookies()).set(COOKIE, token, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 7 * 86400 });
}
export async function destroySession() { (await cookies()).delete(COOKIE); }

export async function getSession(): Promise<Session | null> {
  const t = (await cookies()).get(COOKIE)?.value;
  if (!t) return null;
  try {
    const { payload } = await jwtVerify(t, secret());
    const s = payload as unknown as Session;
    // re-check the account is still active (revocation)
    const u = await db.user.findUnique({ where: { id: s.userId }, select: { active: true, role: true } });
    if (!u || !u.active) return null;
    return { ...s, role: u.role as Role };
  } catch { return null; }
}

/** For pages: redirect to login / home when not allowed. */
export async function requirePage(m: Module): Promise<Session> {
  const s = await getSession();
  if (!s) redirect("/login");
  if (!can(s.role, m)) redirect(homeFor(s.role));
  return s;
}
/** For server actions / route handlers: throw when not allowed. */
export async function requireAction(m: Module): Promise<Session> {
  const s = await getSession();
  if (!s) throw new Error("Not authenticated");
  if (!can(s.role, m)) throw new Error("Forbidden");
  return s;
}
export async function log(s: Session, action: string, entity?: string, entityId?: string, detail?: string) {
  await db.activityLog.create({ data: { restaurantId: s.restaurantId, userId: s.userId, action, entity, entityId, detail } });
}
