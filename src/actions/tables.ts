"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireAction } from "@/lib/auth";
import { emit } from "@/lib/events";

type Res = { ok: true } | { ok: false; error: string };
const fail = (e: unknown): Res => ({ ok: false, error: e instanceof z.ZodError ? e.issues[0]?.message ?? "Invalid" : e instanceof Error ? e.message : "Unexpected error" });
const done = (R: string): Res => { revalidatePath("/tables"); emit(R, "table"); return { ok: true }; };
const manage = ["OWNER", "MANAGER", "SUPER_ADMIN"];

export async function saveTable(input: unknown): Promise<Res> {
  try {
    const s = await requireAction("tables");
    if (!manage.includes(s.role)) throw new Error("Forbidden");
    const t = z.object({ number: z.number().int().min(1).max(999), seats: z.number().int().min(1).max(40), zone: z.string().trim().min(1).max(40) }).parse(input);
    if (await db.table.findFirst({ where: { restaurantId: s.restaurantId, number: t.number } })) throw new Error("Table number already exists");
    await db.table.create({ data: { ...t, restaurantId: s.restaurantId, x: 5, y: 5 } });
    return done(s.restaurantId);
  } catch (e) { return fail(e); }
}

export async function moveTable(id: string, x: number, y: number): Promise<Res> {
  try {
    const s = await requireAction("tables");
    if (!manage.includes(s.role)) throw new Error("Forbidden");
    const p = z.object({ x: z.number().min(0).max(92), y: z.number().min(0).max(90) }).parse({ x, y });
    await db.table.updateMany({ where: { id, restaurantId: s.restaurantId }, data: { x: Math.round(p.x), y: Math.round(p.y) } });
    return done(s.restaurantId);
  } catch (e) { return fail(e); }
}

export async function deleteTable(id: string): Promise<Res> {
  try {
    const s = await requireAction("tables");
    if (!manage.includes(s.role)) throw new Error("Forbidden");
    if (await db.order.count({ where: { tableId: id, restaurantId: s.restaurantId, status: { in: ["PENDING", "PREPARING", "READY"] } } })) throw new Error("Table has active orders");
    if (await db.order.count({ where: { tableId: id } })) throw new Error("Table has order history and cannot be deleted");
    await db.reservation.deleteMany({ where: { tableId: id, restaurantId: s.restaurantId } });
    await db.table.deleteMany({ where: { id, restaurantId: s.restaurantId } });
    return done(s.restaurantId);
  } catch (e) { return fail(e); }
}

export async function freeTable(id: string): Promise<Res> {
  try {
    const s = await requireAction("tables");
    if (await db.order.count({ where: { tableId: id, restaurantId: s.restaurantId, status: { in: ["PENDING", "PREPARING", "READY"] } } })) throw new Error("Table has active orders");
    await db.table.updateMany({ where: { id, restaurantId: s.restaurantId }, data: { status: "AVAILABLE" } });
    return done(s.restaurantId);
  } catch (e) { return fail(e); }
}

const resIn = z.object({ tableId: z.string(), name: z.string().trim().min(1).max(100), phone: z.string().max(40).nullish(), guests: z.number().int().min(1).max(60), at: z.string().min(1), notes: z.string().max(300).nullish() });
export async function createReservation(input: unknown): Promise<Res> {
  try {
    const s = await requireAction("tables");
    const r = resIn.parse(input);
    const at = new Date(r.at);
    if (isNaN(at.getTime())) throw new Error("Invalid date");
    if (at.getTime() < Date.now() - 15 * 60000) throw new Error("Reservation is in the past");
    const t = await db.table.findFirst({ where: { id: r.tableId, restaurantId: s.restaurantId } });
    if (!t) throw new Error("Unknown table");
    if (r.guests > t.seats) throw new Error(`Table ${t.number} seats ${t.seats} guests max`);
    const clash = await db.reservation.count({ where: { tableId: t.id, status: "BOOKED", at: { gt: new Date(at.getTime() - 2 * 3600000), lt: new Date(at.getTime() + 2 * 3600000) } } });
    if (clash) throw new Error("Table already reserved around that time");
    await db.reservation.create({ data: { restaurantId: s.restaurantId, tableId: t.id, name: r.name, phone: r.phone || null, guests: r.guests, at, notes: r.notes || null } });
    return done(s.restaurantId);
  } catch (e) { return fail(e); }
}

export async function updateReservation(id: string, status: string): Promise<Res> {
  try {
    const s = await requireAction("tables");
    const st = z.enum(["SEATED", "CANCELLED", "NO_SHOW"]).parse(status);
    const r = await db.reservation.findFirst({ where: { id, restaurantId: s.restaurantId } });
    if (!r) throw new Error("Not found");
    await db.reservation.update({ where: { id }, data: { status: st } });
    if (st === "SEATED") await db.table.update({ where: { id: r.tableId }, data: { status: "OCCUPIED" } });
    return done(s.restaurantId);
  } catch (e) { return fail(e); }
}
