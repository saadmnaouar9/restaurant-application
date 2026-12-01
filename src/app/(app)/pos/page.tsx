import { requirePage } from "@/lib/auth";
import { db } from "@/lib/db";
import { num } from "@/lib/format";
import { PosClient } from "./client";

export default async function PosPage() {
  const s = await requirePage("pos");
  const [rest, categories, products, tables, customers] = await Promise.all([
    db.restaurant.findUniqueOrThrow({ where: { id: s.restaurantId } }),
    db.category.findMany({ where: { restaurantId: s.restaurantId }, orderBy: { sort: "asc" } }),
    db.product.findMany({
      where: { restaurantId: s.restaurantId }, orderBy: { name: "asc" },
      include: { variations: true, modifierGroups: { include: { group: { include: { options: true } } } } },
    }),
    db.table.findMany({ where: { restaurantId: s.restaurantId }, orderBy: { number: "asc" } }),
    db.customer.findMany({ where: { restaurantId: s.restaurantId }, orderBy: { name: "asc" } }),
  ]);
  return (
    <PosClient
      tax={{ rate: num(rest.taxRate), inclusive: rest.taxInclusive }}
      categories={categories.map((c) => ({ id: c.id, name: c.name }))}
      products={products.map((p) => ({
        id: p.id, name: p.name, categoryId: p.categoryId, price: num(p.price), imageUrl: p.imageUrl, available: p.available,
        variations: p.variations.map((v) => ({ id: v.id, name: v.name, delta: num(v.priceDelta) })),
        groups: p.modifierGroups.map((g) => ({ id: g.group.id, name: g.group.name, options: g.group.options.map((o) => ({ id: o.id, name: o.name, price: num(o.price) })) })),
      }))}
      tables={tables.map((t) => ({ id: t.id, number: t.number, seats: t.seats, status: t.status }))}
      customers={customers.map((c) => ({ id: c.id, name: c.name, phone: c.phone, points: c.points }))}
    />
  );
}
