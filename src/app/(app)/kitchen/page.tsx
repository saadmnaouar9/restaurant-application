import { requirePage } from "@/lib/auth";
import { db } from "@/lib/db";
import { startOfDay } from "@/lib/stats";
import { KitchenClient } from "./client";

export default async function Kitchen() {
  const s = await requirePage("kitchen");
  const orders = await db.order.findMany({
    where: { restaurantId: s.restaurantId, OR: [{ status: { in: ["PENDING", "PREPARING", "READY"] } }, { status: "COMPLETED", completedAt: { gte: startOfDay() } }] },
    orderBy: { createdAt: "asc" }, take: 150, include: { items: { include: { product: { select: { imageUrl: true } } } }, table: true },
  });
  return (
    <KitchenClient
      orders={orders.map((o) => ({
        id: o.id, code: o.code, type: o.type, status: o.status, table: o.table?.number ?? null, notes: o.notes, createdAt: o.createdAt.toISOString(),
        items: o.items.map((i) => ({ id: i.id, name: i.name, qty: i.quantity, station: i.station, imageUrl: i.product?.imageUrl ?? null, detail: [i.variation, i.modifiers, i.note].filter(Boolean).join(" · ") })),
      }))}
    />
  );
}
