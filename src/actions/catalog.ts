"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { log, requireAction } from "@/lib/auth";

type Res<T = object> = ({ ok: true } & T) | { ok: false; error: string };
const fail = (e: unknown): { ok: false; error: string } => ({ ok: false, error: e instanceof z.ZodError ? e.issues.map((i) => `${i.path.join(".")}: ${i.message}`)[0] : e instanceof Error ? e.message : "Unexpected error" });

const productIn = z.object({
  id: z.string().nullish(),
  name: z.string().trim().min(1).max(120),
  nameAr: z.string().trim().max(120).nullish(),
  nameEn: z.string().trim().max(120).nullish(),
  description: z.string().max(500).nullish(),
  categoryId: z.string(),
  price: z.number().min(0).max(100000),
  imageUrl: z.string().max(500).nullish(),
  available: z.boolean(),
  variations: z.array(z.object({ name: z.string().trim().min(1).max(60), priceDelta: z.number().min(-100000).max(100000) })),
  groupIds: z.array(z.string()),
  recipe: z.array(z.object({ ingredientId: z.string(), quantity: z.number().positive() })),
});

export async function saveProduct(input: unknown): Promise<Res> {
  try {
    const s = await requireAction("products");
    const p = productIn.parse(input);
    const R = s.restaurantId;
    if (!(await db.category.findFirst({ where: { id: p.categoryId, restaurantId: R } }))) throw new Error("Unknown category");
    const ings = await db.ingredient.count({ where: { restaurantId: R, id: { in: p.recipe.map((r) => r.ingredientId) } } });
    if (ings !== new Set(p.recipe.map((r) => r.ingredientId)).size) throw new Error("Unknown ingredient in recipe");
    const groups = await db.modifierGroup.count({ where: { restaurantId: R, id: { in: p.groupIds } } });
    if (groups !== p.groupIds.length) throw new Error("Unknown extras group");
    const data = { name: p.name, nameAr: p.nameAr || null, nameEn: p.nameEn || null, description: p.description || null, categoryId: p.categoryId, price: p.price, imageUrl: p.imageUrl || null, available: p.available };
    const rel = {
      variations: { deleteMany: {}, create: p.variations },
      modifierGroups: { deleteMany: {}, create: p.groupIds.map((groupId) => ({ groupId })) },
      recipe: { deleteMany: {}, create: p.recipe },
    };
    if (p.id) {
      if (!(await db.product.findFirst({ where: { id: p.id, restaurantId: R } }))) throw new Error("Not found");
      await db.product.update({ where: { id: p.id }, data: { ...data, ...rel } });
    } else {
      await db.product.create({ data: { ...data, restaurantId: R, variations: { create: p.variations }, modifierGroups: { create: p.groupIds.map((groupId) => ({ groupId })) }, recipe: { create: p.recipe } } });
    }
    await log(s, p.id ? "product.update" : "product.create", "product", p.id ?? undefined, p.name);
    revalidatePath("/products"); revalidatePath("/pos");
    return { ok: true };
  } catch (e) { return fail(e); }
}

export async function deleteProduct(id: string): Promise<Res> {
  try {
    const s = await requireAction("products");
    const r = await db.product.deleteMany({ where: { id, restaurantId: s.restaurantId } });
    if (!r.count) throw new Error("Not found");
    await log(s, "product.delete", "product", id);
    revalidatePath("/products");
    return { ok: true };
  } catch (e) { return fail(e); }
}

export async function toggleAvailable(id: string, available: boolean): Promise<Res> {
  try {
    const s = await requireAction("products");
    await db.product.updateMany({ where: { id, restaurantId: s.restaurantId }, data: { available } });
    revalidatePath("/products"); revalidatePath("/pos");
    return { ok: true };
  } catch (e) { return fail(e); }
}

const catIn = z.object({ id: z.string().nullish(), name: z.string().trim().min(1).max(60), nameAr: z.string().max(60).nullish(), nameEn: z.string().max(60).nullish(), station: z.enum(["KITCHEN", "GRILL", "BAR", "DESSERT"]) });
export async function saveCategory(input: unknown): Promise<Res> {
  try {
    const s = await requireAction("products");
    const c = catIn.parse(input);
    const data = { name: c.name, nameAr: c.nameAr || null, nameEn: c.nameEn || null, station: c.station };
    if (c.id) { const r = await db.category.updateMany({ where: { id: c.id, restaurantId: s.restaurantId }, data }); if (!r.count) throw new Error("Not found"); }
    else await db.category.create({ data: { ...data, restaurantId: s.restaurantId, sort: await db.category.count({ where: { restaurantId: s.restaurantId } }) } });
    revalidatePath("/products");
    return { ok: true };
  } catch (e) { return fail(e); }
}
export async function deleteCategory(id: string): Promise<Res> {
  try {
    const s = await requireAction("products");
    if (await db.product.count({ where: { categoryId: id, restaurantId: s.restaurantId } })) throw new Error("Category still has dishes");
    await db.category.deleteMany({ where: { id, restaurantId: s.restaurantId } });
    revalidatePath("/products");
    return { ok: true };
  } catch (e) { return fail(e); }
}

const groupIn = z.object({ id: z.string().nullish(), name: z.string().trim().min(1).max(60), options: z.array(z.object({ name: z.string().trim().min(1).max(60), price: z.number().min(0) })).min(1) });
export async function saveGroup(input: unknown): Promise<Res> {
  try {
    const s = await requireAction("products");
    const g = groupIn.parse(input);
    if (g.id) {
      if (!(await db.modifierGroup.findFirst({ where: { id: g.id, restaurantId: s.restaurantId } }))) throw new Error("Not found");
      await db.modifierGroup.update({ where: { id: g.id }, data: { name: g.name, options: { deleteMany: {}, create: g.options } } });
    } else await db.modifierGroup.create({ data: { restaurantId: s.restaurantId, name: g.name, options: { create: g.options } } });
    revalidatePath("/products");
    return { ok: true };
  } catch (e) { return fail(e); }
}
