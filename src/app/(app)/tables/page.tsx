import { requirePage } from "@/lib/auth";
import { db } from "@/lib/db";
import { num } from "@/lib/format";
import { TablesClient } from "./client";

export default async function Tables() {
  const s = await requirePage("tables");
  const now = Date.now();
  const [tables, reservations] = await Promise.all([
    db.table.findMany({
      where: { restaurantId: s.restaurantId }, orderBy: { number: "asc" },
      include: { orders: { where: { status: { in: ["PENDING", "PREPARING", "READY"] } }, select: { id: true, code: true, total: true, status: true, paymentStatus: true } } },
    }),
    db.reservation.findMany({ where: { restaurantId: s.restaurantId, status: "BOOKED", at: { gte: new Date(now - 3600000) } }, orderBy: { at: "asc" }, include: { table: true } }),
  ]);
  return (
    <TablesClient
      canManage={["OWNER", "MANAGER", "SUPER_ADMIN"].includes(s.role)}
      tables={tables.map((t) => {
        const soon = reservations.some((r) => r.tableId === t.id && r.at.getTime() - now < 3600000);
        return { id: t.id, number: t.number, seats: t.seats, zone: t.zone, x: t.x, y: t.y, status: t.status === "OCCUPIED" || t.orders.length ? "OCCUPIED" : soon || t.status === "RESERVED" ? "RESERVED" : "AVAILABLE", orders: t.orders.map((o) => ({ id: o.id, code: o.code, total: num(o.total), status: o.status })) };
      })}
      reservations={reservations.map((r) => ({ id: r.id, table: r.table.number, tableId: r.tableId, name: r.name, phone: r.phone, guests: r.guests, at: r.at.toISOString() }))}
    />
  );
}
