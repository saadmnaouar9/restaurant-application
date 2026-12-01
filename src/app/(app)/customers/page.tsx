import { requirePage } from "@/lib/auth";
import { db } from "@/lib/db";
import { num } from "@/lib/format";
import { CustomersClient } from "./client";

export default async function Customers() {
  const s = await requirePage("customers");
  const cs = await db.customer.findMany({ where: { restaurantId: s.restaurantId }, orderBy: { name: "asc" }, include: { orders: { where: { status: { not: "CANCELLED" } }, select: { total: true, paymentStatus: true } } } });
  return (
    <CustomersClient
      canDelete={["OWNER", "MANAGER", "SUPER_ADMIN"].includes(s.role)}
      customers={cs.map((c) => ({ id: c.id, name: c.name, phone: c.phone, email: c.email, address: c.address, points: c.points, orders: c.orders.length, spent: c.orders.filter((o) => o.paymentStatus === "PAID").reduce((a, o) => a + num(o.total), 0) }))}
    />
  );
}
