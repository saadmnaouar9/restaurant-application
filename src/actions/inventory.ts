"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { log, requireAction } from "@/lib/auth";

type Res = { ok: true } | { ok: false; error: string };
const fail = (e: unknown): Res => ({ ok: false, error: e instanceof z.ZodError ? `${e.issues[0]?.path.join(".")}: ${e.issues[0]?.message}` : e instanceof Error ? e.message : "Unexpected error" });
const ok = (): Res => { revalidatePath("/inventory"); return { ok: true }; };

const ingIn = z.object({ id: z.string().nullish(), name: z.string().trim().min(1).max(80), unit: z.string().trim().min(1).max(12), minStock: z.number().min(0), costPerUnit: z.number().min(0), supplierId: z.string().nullish(), stock: z.number().min(0).optional() });
export async function saveIngredient(input: unknown): Promise<Res> {
  try {
    const s = await requireAction("inventory");
    const i = ingIn.parse(input);
    if (i.supplierId && !(await db.supplier.findFirst({ where: { id: i.supplierId, restaurantId: s.restaurantId } }))) throw new Error("Unknown supplier");
    const data = { name: i.name, unit: i.unit, minStock: i.minStock, costPerUnit: i.costPerUnit, supplierId: i.supplierId || null };
    if (i.id) { const r = await db.ingredient.updateMany({ where: { id: i.id, restaurantId: s.restaurantId }, data }); if (!r.count) throw new Error("Not found"); }
    else {
      const c = await db.ingredient.create({ data: { ...data, restaurantId: s.restaurantId, stock: i.stock ?? 0 } });
      if (i.stock) await db.stockMovement.create({ data: { ingredientId: c.id, type: "ADJUSTMENT", quantity: i.stock, reason: "Opening stock" } });
    }
    await log(s, "ingredient.save", "ingredient", i.id ?? undefined, i.name);
    return ok();
  } catch (e) { return fail(e); }
}

export async function deleteIngredient(id: string): Promise<Res> {
  try {
    const s = await requireAction("inventory");
    if (await db.recipeItem.count({ where: { ingredientId: id } })) throw new Error("Ingredient is used in a recipe");
    if (await db.purchaseItem.count({ where: { ingredientId: id } })) throw new Error("Ingredient is used in purchase orders");
    await db.ingredient.deleteMany({ where: { id, restaurantId: s.restaurantId } });
    return ok();
  } catch (e) { return fail(e); }
}

const adjIn = z.object({ ingredientId: z.string(), type: z.enum(["WASTE", "ADJUSTMENT"]), quantity: z.number().refine((n) => n !== 0, "Quantity cannot be 0"), reason: z.string().trim().max(200).nullish() });
/** WASTE: quantity entered positive, stock decreases. ADJUSTMENT: signed correction after a stock count. */
export async function adjustStock(input: unknown): Promise<Res> {
  try {
    const s = await requireAction("inventory");
    const a = adjIn.parse(input);
    const delta = a.type === "WASTE" ? -Math.abs(a.quantity) : a.quantity;
    await db.$transaction(async (tx) => {
      const ing = await tx.ingredient.findFirst({ where: { id: a.ingredientId, restaurantId: s.restaurantId } });
      if (!ing) throw new Error("Not found");
      if (Number(ing.stock) + delta < 0) throw new Error("Stock cannot go below zero");
      await tx.ingredient.update({ where: { id: ing.id }, data: { stock: { increment: delta } } });
      await tx.stockMovement.create({ data: { ingredientId: ing.id, type: a.type, quantity: delta, reason: a.reason || null } });
    });
    await log(s, `stock.${a.type.toLowerCase()}`, "ingredient", a.ingredientId, `${delta}`);
    return ok();
  } catch (e) { return fail(e); }
}

const supIn = z.object({ id: z.string().nullish(), name: z.string().trim().min(1).max(100), phone: z.string().max(40).nullish(), email: z.string().email().or(z.literal("")).nullish() });
export async function saveSupplier(input: unknown): Promise<Res> {
  try {
    const s = await requireAction("inventory");
    const p = supIn.parse(input);
    const data = { name: p.name, phone: p.phone || null, email: p.email || null };
    if (p.id) await db.supplier.updateMany({ where: { id: p.id, restaurantId: s.restaurantId }, data });
    else await db.supplier.create({ data: { ...data, restaurantId: s.restaurantId } });
    return ok();
  } catch (e) { return fail(e); }
}

const poIn = z.object({ supplierId: z.string(), items: z.array(z.object({ ingredientId: z.string(), quantity: z.number().positive(), unitCost: z.number().min(0) })).min(1, "Add at least one item") });
export async function createPurchase(input: unknown): Promise<Res> {
  try {
    const s = await requireAction("inventory");
    const p = poIn.parse(input);
    if (!(await db.supplier.findFirst({ where: { id: p.supplierId, restaurantId: s.restaurantId } }))) throw new Error("Unknown supplier");
    const n = await db.ingredient.count({ where: { restaurantId: s.restaurantId, id: { in: p.items.map((i) => i.ingredientId) } } });
    if (n !== new Set(p.items.map((i) => i.ingredientId)).size) throw new Error("Unknown ingredient");
    await db.purchaseOrder.create({ data: { restaurantId: s.restaurantId, supplierId: p.supplierId, status: "ORDERED", total: p.items.reduce((t, i) => t + i.quantity * i.unitCost, 0), items: { create: p.items } } });
    await log(s, "purchase.create", "purchase");
    return ok();
  } catch (e) { return fail(e); }
}

export async function receivePurchase(id: string): Promise<Res> {
  try {
    const s = await requireAction("inventory");
    await db.$transaction(async (tx) => {
      const po = await tx.purchaseOrder.findFirst({ where: { id, restaurantId: s.restaurantId }, include: { items: true } });
      if (!po) throw new Error("Not found");
      if (po.status !== "ORDERED" && po.status !== "DRAFT") throw new Error("Purchase already " + po.status.toLowerCase());
      for (const it of po.items) {
        await tx.ingredient.update({ where: { id: it.ingredientId }, data: { stock: { increment: Number(it.quantity) }, costPerUnit: it.unitCost } });
        await tx.stockMovement.create({ data: { ingredientId: it.ingredientId, type: "PURCHASE", quantity: it.quantity, reason: `PO ${po.id.slice(-6)}` } });
      }
      await tx.purchaseOrder.update({ where: { id }, data: { status: "RECEIVED", receivedAt: new Date() } });
    });
    await log(s, "purchase.receive", "purchase", id);
    return ok();
  } catch (e) { return fail(e); }
}

export async function cancelPurchase(id: string): Promise<Res> {
  try {
    const s = await requireAction("inventory");
    const r = await db.purchaseOrder.updateMany({ where: { id, restaurantId: s.restaurantId, status: { in: ["ORDERED", "DRAFT"] } }, data: { status: "CANCELLED" } });
    if (!r.count) throw new Error("Cannot cancel");
    return ok();
  } catch (e) { return fail(e); }
}
