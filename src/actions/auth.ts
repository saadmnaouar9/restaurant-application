"use server";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { createSession, destroySession, getSession, log, verifyPassword } from "@/lib/auth";
import { homeFor, type Role } from "@/lib/perms";

const schema = z.object({ email: z.string().email(), password: z.string().min(1) });

// naive in-memory throttle: 8 failures / 10 min per email
const fails = new Map<string, { n: number; t: number }>();

export async function login(_: unknown, fd: FormData): Promise<{ error?: string }> {
  const p = schema.safeParse({ email: String(fd.get("email") ?? "").trim().toLowerCase(), password: fd.get("password") });
  if (!p.success) return { error: "Invalid email or password" };
  const f = fails.get(p.data.email);
  if (f && Date.now() - f.t < 600000 && f.n >= 8) return { error: "Too many attempts. Try again later." };

  const u = await db.user.findUnique({ where: { email: p.data.email } });
  const ok = u && u.active && (await verifyPassword(p.data.password, u.passwordHash));
  if (!u || !ok) {
    fails.set(p.data.email, { n: (f && Date.now() - f.t < 600000 ? f.n : 0) + 1, t: Date.now() });
    return { error: "Invalid email or password" };
  }
  fails.delete(p.data.email);
  const s = { userId: u.id, restaurantId: u.restaurantId, role: u.role as Role, name: u.name, email: u.email };
  await createSession(s);
  await log(s, "login", "user", u.id);
  redirect(homeFor(s.role));
}

export async function logout() {
  const s = await getSession();
  if (s) await log(s, "logout", "user", s.userId);
  await destroySession();
  redirect("/login");
}

export async function setLocale(locale: string) {
  if (!["fr", "ar", "en"].includes(locale)) return;
  (await cookies()).set("rf_locale", locale, { path: "/", maxAge: 365 * 86400, sameSite: "lax" });
}
