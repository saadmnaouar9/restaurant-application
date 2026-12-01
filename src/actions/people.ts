"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { hashPassword, log, requireAction } from "@/lib/auth";

type Res = { ok: true } | { ok: false; error: string };
const fail = (e: unknown): Res => ({ ok: false, error: e instanceof z.ZodError ? `${e.issues[0]?.path.join(".")}: ${e.issues[0]?.message}` : e instanceof Error ? e.message : "Unexpected error" });

const custIn = z.object({ id: z.string().nullish(), name: z.string().trim().min(1).max(100), phone: z.string().trim().max(40).nullish(), email: z.string().email().or(z.literal("")).nullish(), address: z.string().max(300).nullish() });
export async function saveCustomer(input: unknown): Promise<Res> {
  try {
    const s = await requireAction("customers");
    const c = custIn.parse(input);
    const data = { name: c.name, phone: c.phone || null, email: c.email || null, address: c.address || null };
    if (c.id) { const r = await db.customer.updateMany({ where: { id: c.id, restaurantId: s.restaurantId }, data }); if (!r.count) throw new Error("Not found"); }
    else await db.customer.create({ data: { ...data, restaurantId: s.restaurantId } });
    revalidatePath("/customers");
    return { ok: true };
  } catch (e) { return fail(e); }
}
export async function deleteCustomer(id: string): Promise<Res> {
  try {
    const s = await requireAction("customers");
    if (!["OWNER", "MANAGER", "SUPER_ADMIN"].includes(s.role)) throw new Error("Forbidden");
    if (await db.order.count({ where: { customerId: id } })) throw new Error("Customer has orders and cannot be deleted");
    await db.customer.deleteMany({ where: { id, restaurantId: s.restaurantId } });
    revalidatePath("/customers");
    return { ok: true };
  } catch (e) { return fail(e); }
}

const ROLES = ["OWNER", "MANAGER", "CASHIER", "KITCHEN", "WAITER"] as const;
const userIn = z.object({
  id: z.string().nullish(), name: z.string().trim().min(1).max(100), email: z.string().trim().toLowerCase().email(),
  role: z.enum(ROLES), phone: z.string().max(40).nullish(), active: z.boolean(),
  password: z.string().min(8, "Password must be at least 8 characters").max(100).or(z.literal("")).nullish(),
});
export async function saveUser(input: unknown): Promise<Res> {
  try {
    const s = await requireAction("employees");
    const u = userIn.parse(input);
    const isOwner = s.role === "OWNER" || s.role === "SUPER_ADMIN";
    if (u.role === "OWNER" && !isOwner) throw new Error("Only an owner can assign the owner role");
    const dup = await db.user.findFirst({ where: { email: u.email, id: u.id ? { not: u.id } : undefined } });
    if (dup) throw new Error("Email already in use");
    if (u.id) {
      const t = await db.user.findFirst({ where: { id: u.id, restaurantId: s.restaurantId } });
      if (!t) throw new Error("Not found");
      if (t.role === "OWNER" && !isOwner) throw new Error("Only an owner can modify an owner");
      if (u.id === s.userId && (!u.active || u.role !== t.role)) throw new Error("You cannot deactivate or change your own role");
      await db.user.update({ where: { id: u.id }, data: { name: u.name, email: u.email, role: u.role, phone: u.phone || null, active: u.active, ...(u.password ? { passwordHash: await hashPassword(u.password) } : {}) } });
    } else {
      if (!u.password) throw new Error("Password is required");
      await db.user.create({ data: { restaurantId: s.restaurantId, name: u.name, email: u.email, role: u.role, phone: u.phone || null, active: u.active, passwordHash: await hashPassword(u.password) } });
    }
    await log(s, u.id ? "user.update" : "user.create", "user", u.id ?? undefined, `${u.email} (${u.role})`);
    revalidatePath("/employees");
    return { ok: true };
  } catch (e) { return fail(e); }
}

export async function clock(): Promise<Res> {
  try {
    const s = await requireAction("employees").catch(async () => {
      // every logged-in staff member may clock themselves in/out
      const { getSession } = await import("@/lib/auth");
      const x = await getSession(); if (!x) throw new Error("Not authenticated"); return x;
    });
    const open = await db.attendance.findFirst({ where: { userId: s.userId, clockOut: null }, orderBy: { clockIn: "desc" } });
    if (open) await db.attendance.update({ where: { id: open.id }, data: { clockOut: new Date() } });
    else await db.attendance.create({ data: { userId: s.userId } });
    revalidatePath("/employees");
    return { ok: true };
  } catch (e) { return fail(e); }
}
