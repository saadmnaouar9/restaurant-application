"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { log, requireAction } from "@/lib/auth";

type Res = { ok: true } | { ok: false; error: string };
const fail = (e: unknown): Res => ({ ok: false, error: e instanceof z.ZodError ? `${e.issues[0]?.path.join(".")}: ${e.issues[0]?.message}` : e instanceof Error ? e.message : "Unexpected error" });

const expIn = z.object({ label: z.string().trim().min(1).max(120), category: z.string().trim().min(1).max(40), amount: z.number().positive().max(10_000_000), date: z.string().min(8) });
export async function addExpense(input: unknown): Promise<Res> {
  try {
    const s = await requireAction("reports");
    const e = expIn.parse(input);
    const date = new Date(e.date);
    if (isNaN(date.getTime())) throw new Error("Invalid date");
    await db.expense.create({ data: { restaurantId: s.restaurantId, label: e.label, category: e.category, amount: e.amount, date } });
    await log(s, "expense.create", "expense", undefined, `${e.label} ${e.amount}`);
    revalidatePath("/reports");
    return { ok: true };
  } catch (e) { return fail(e); }
}
export async function deleteExpense(id: string): Promise<Res> {
  try {
    const s = await requireAction("reports");
    await db.expense.deleteMany({ where: { id, restaurantId: s.restaurantId } });
    revalidatePath("/reports");
    return { ok: true };
  } catch (e) { return fail(e); }
}

const DAYS = z.object({ open: z.string().regex(/^\d{2}:\d{2}$/), close: z.string().regex(/^\d{2}:\d{2}$/), closed: z.boolean() });
const setIn = z.object({
  name: z.string().trim().min(1).max(100), phone: z.string().max(40).nullish(), email: z.string().email().or(z.literal("")).nullish(),
  address: z.string().max(200).nullish(), city: z.string().max(60).nullish(), logoUrl: z.string().max(300).nullish(),
  primaryColor: z.string().regex(/^#[0-9a-fA-F]{6}$/), currency: z.string().regex(/^[A-Z]{3}$/),
  taxRate: z.number().min(0).max(100), taxInclusive: z.boolean(), defaultLocale: z.enum(["fr", "ar", "en"]),
  receiptHeader: z.string().max(200).nullish(), receiptFooter: z.string().max(200).nullish(), loyaltyRate: z.number().int().min(1).max(10000),
  openingHours: z.record(z.string(), DAYS),
});
export async function saveSettings(input: unknown): Promise<Res> {
  try {
    const s = await requireAction("settings");
    const p = setIn.parse(input);
    await db.restaurant.update({
      where: { id: s.restaurantId },
      data: { ...p, phone: p.phone || null, email: p.email || null, address: p.address || null, city: p.city || null, logoUrl: p.logoUrl || null, receiptHeader: p.receiptHeader || null, receiptFooter: p.receiptFooter || null },
    });
    await log(s, "settings.update", "restaurant", s.restaurantId);
    revalidatePath("/", "layout");
    return { ok: true };
  } catch (e) { return fail(e); }
}
