import { requirePage } from "@/lib/auth";
import { db } from "@/lib/db";
import { num } from "@/lib/format";
import { addDays, startOfDay } from "@/lib/stats";
import { InventoryClient } from "./client";

export default async function Inventory() {
  const s = await requirePage("inventory");
  const R = s.restaurantId;
  const week = addDays(startOfDay(), -7);
  const [ings, suppliers, purchases, moves, usage] = await Promise.all([
    db.ingredient.findMany({ where: { restaurantId: R }, orderBy: { name: "asc" } }),
    db.supplier.findMany({ where: { restaurantId: R }, orderBy: { name: "asc" } }),
    db.purchaseOrder.findMany({ where: { restaurantId: R }, orderBy: { createdAt: "desc" }, take: 30, include: { supplier: true, items: { include: { ingredient: true } } } }),
    db.stockMovement.findMany({ where: { ingredient: { restaurantId: R }, type: { in: ["WASTE", "ADJUSTMENT", "PURCHASE"] } }, orderBy: { createdAt: "desc" }, take: 40, include: { ingredient: true } }),
    db.stockMovement.groupBy({ by: ["ingredientId", "type"], where: { ingredient: { restaurantId: R }, type: { in: ["USAGE", "WASTE"] }, createdAt: { gte: week } }, _sum: { quantity: true } }),
  ]);
  const u = (id: string, type: string) => Math.abs(num(usage.find((x) => x.ingredientId === id && x.type === type)?._sum.quantity));
  return (
    <InventoryClient
      ingredients={ings.map((i) => ({ id: i.id, name: i.name, unit: i.unit, stock: num(i.stock), min: num(i.minStock), cost: num(i.costPerUnit), supplierId: i.supplierId, used7: u(i.id, "USAGE"), wasted7: u(i.id, "WASTE") }))}
      suppliers={suppliers.map((x) => ({ id: x.id, name: x.name, phone: x.phone, email: x.email }))}
      purchases={purchases.map((p) => ({ id: p.id, supplier: p.supplier.name, status: p.status, total: num(p.total), at: p.createdAt.toISOString(), items: p.items.map((i) => `${num(i.quantity)} ${i.ingredient.unit} ${i.ingredient.name}`) }))}
      moves={moves.map((m) => ({ id: m.id, name: m.ingredient.name, unit: m.ingredient.unit, type: m.type, qty: num(m.quantity), reason: m.reason, at: m.createdAt.toISOString() }))}
    />
  );
}
