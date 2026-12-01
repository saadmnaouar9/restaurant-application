import { requirePage } from "@/lib/auth";
import { db } from "@/lib/db";
import { QrClient } from "./client";

export default async function MenuQr() {
  const s = await requirePage("menu");
  const [r, tables] = await Promise.all([
    db.restaurant.findUniqueOrThrow({ where: { id: s.restaurantId }, select: { slug: true, name: true } }),
    db.table.findMany({ where: { restaurantId: s.restaurantId }, orderBy: { number: "asc" }, select: { number: true } }),
  ]);
  return <QrClient slug={r.slug} name={r.name} tables={tables.map((t) => t.number)} />;
}
