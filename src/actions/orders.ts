"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { log, requireAction } from "@/lib/auth";
import { createOrder, orderInput, recordPayment, setOrderStatus } from "@/lib/orders";

type Res<T = object> = ({ ok: true } & T) | { ok: false; error: string };
const fail = (e: unknown): { ok: false; error: string } => ({ ok: false, error: e instanceof z.ZodError ? e.issues[0]?.message ?? "Invalid data" : e instanceof Error ? e.message : "Unexpected error" });

export async function placeOrder(input: unknown): Promise<Res<{ id: string; code: string; total: number }>> {
  try {
    const s = await requireAction("pos");
    const o = await createOrder(s.restaurantId, s.userId, orderInput.parse(input));
    await log(s, "order.create", "order", o.id, o.code);
    return { ok: true, id: o.id, code: o.code, total: Number(o.total) };
  } catch (e) { return fail(e); }
}

const payIn = z.object({ orderId: z.string(), method: z.enum(["CASH", "CARD"]), amount: z.number().positive(), reference: z.string().max(60).nullish() });
export async function payOrder(input: unknown): Promise<Res<{ due: number; change: number; full: boolean }>> {
  try {
    const s = await requireAction("orders");
    if (s.role === "KITCHEN") throw new Error("Forbidden");
    const p = payIn.parse(input);
    if (p.method === "CARD" && !p.reference?.trim()) throw new Error("Enter the card terminal approval/reference number");
    const r = await recordPayment(s.restaurantId, p.orderId, p.method, p.amount, p.reference);
    await log(s, "order.payment", "order", p.orderId, `${p.method} ${p.amount}`);
    revalidatePath("/orders");
    return { ok: true, ...r };
  } catch (e) { return fail(e); }
}

export async function changeStatus(orderId: string, status: string): Promise<Res> {
  try {
    const s = await requireAction("orders");
    const st = z.enum(["PENDING", "PREPARING", "READY", "COMPLETED", "CANCELLED"]).parse(status);
    if (st === "CANCELLED" && !["OWNER", "MANAGER", "SUPER_ADMIN", "CASHIER"].includes(s.role)) throw new Error("Forbidden");
    await setOrderStatus(s.restaurantId, orderId, st);
    await log(s, "order.status", "order", orderId, st);
    return { ok: true };
  } catch (e) { return fail(e); }
}

export async function kitchenStatus(orderId: string, status: string): Promise<Res> {
  try {
    const s = await requireAction("kitchen");
    const st = z.enum(["PREPARING", "READY", "COMPLETED"]).parse(status);
    await setOrderStatus(s.restaurantId, orderId, st);
    return { ok: true };
  } catch (e) { return fail(e); }
}

export async function transferTable(orderId: string, tableId: string): Promise<Res> {
  try {
    const s = await requireAction("tables");
    await db.$transaction(async (tx) => {
      const o = await tx.order.findFirst({ where: { id: orderId, restaurantId: s.restaurantId, status: { in: ["PENDING", "PREPARING", "READY"] } } });
      if (!o || !o.tableId) throw new Error("Order cannot be transferred");
      const t = await tx.table.findFirst({ where: { id: tableId, restaurantId: s.restaurantId } });
      if (!t) throw new Error("Unknown table");
      if (t.status === "OCCUPIED") throw new Error("Target table is occupied");
      await tx.order.update({ where: { id: orderId }, data: { tableId } });
      await tx.table.update({ where: { id: tableId }, data: { status: "OCCUPIED" } });
      const left = await tx.order.count({ where: { tableId: o.tableId, status: { in: ["PENDING", "PREPARING", "READY"] } } });
      if (!left) await tx.table.update({ where: { id: o.tableId }, data: { status: "AVAILABLE" } });
    });
    const { emit } = await import("@/lib/events");
    emit(s.restaurantId, "order", orderId);
    await log(s, "table.transfer", "order", orderId, tableId);
    revalidatePath("/tables");
    return { ok: true };
  } catch (e) { return fail(e); }
}
