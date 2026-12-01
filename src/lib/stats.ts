import { Prisma } from "@prisma/client";
import { db } from "./db";
import { num } from "./format";

export const startOfDay = (d = new Date()) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
export const addDays = (d: Date, n: number) => new Date(d.getTime() + n * 86400000);

/** Revenue = fully paid, non-cancelled orders. */
const paid = (restaurantId: string, from?: Date, to?: Date): Prisma.OrderWhereInput => ({
  restaurantId, paymentStatus: "PAID", status: { not: "CANCELLED" },
  ...(from || to ? { createdAt: { ...(from && { gte: from }), ...(to && { lt: to }) } } : {}),
});

export async function dailyRevenue(restaurantId: string, from: Date, to: Date) {
  const rows = await db.$queryRaw<{ d: Date; revenue: Prisma.Decimal; orders: bigint }[]>`
    SELECT date_trunc('day', "createdAt") AS d, SUM(total) AS revenue, COUNT(*) AS orders
    FROM "Order" WHERE "restaurantId" = ${restaurantId} AND "paymentStatus" = 'PAID' AND status <> 'CANCELLED'
      AND "createdAt" >= ${from} AND "createdAt" < ${to}
    GROUP BY 1 ORDER BY 1`;
  const map = new Map(rows.map((r) => [new Date(r.d).toDateString(), { revenue: num(r.revenue), orders: Number(r.orders) }]));
  const out: { date: string; label: string; revenue: number; orders: number }[] = [];
  for (let d = startOfDay(from); d < to; d = addDays(d, 1)) {
    const v = map.get(d.toDateString());
    out.push({ date: d.toISOString().slice(0, 10), label: `${d.getDate()}/${d.getMonth() + 1}`, revenue: v?.revenue ?? 0, orders: v?.orders ?? 0 });
  }
  return out;
}

export async function topDishes(restaurantId: string, from?: Date, to?: Date, take = 5) {
  const where = { order: paid(restaurantId, from, to) };
  const g = await db.orderItem.groupBy({ by: ["name"], where, _sum: { quantity: true }, orderBy: { _sum: { quantity: "desc" } }, take });
  const revs = await Promise.all(g.map((x) => db.orderItem.findMany({ where: { ...where, name: x.name }, select: { unitPrice: true, quantity: true } })));
  return g.map((x, i) => ({ name: x.name, qty: x._sum.quantity ?? 0, revenue: revs[i].reduce((s, r) => s + num(r.unitPrice) * r.quantity, 0) }));
}

export async function dashboardData(restaurantId: string) {
  const today = startOfDay();
  const yesterday = addDays(today, -1);
  const week = addDays(today, -6);
  const [all, todayAgg, yAgg, count, recent, statusG, chart, top, tables, kitchen, prep, wk, pays] = await Promise.all([
    db.order.aggregate({ where: paid(restaurantId), _sum: { total: true }, _count: true }),
    db.order.aggregate({ where: paid(restaurantId, today), _sum: { total: true }, _count: true }),
    db.order.aggregate({ where: paid(restaurantId, yesterday, today), _sum: { total: true }, _count: true }),
    db.order.count({ where: { restaurantId, status: { not: "CANCELLED" } } }),
    db.order.findMany({ where: { restaurantId }, orderBy: { createdAt: "desc" }, take: 7, include: { table: true, items: true, payments: { orderBy: { createdAt: "desc" }, take: 1 } } }),
    db.order.groupBy({ by: ["status"], where: { restaurantId, createdAt: { gte: week } }, _count: true }),
    dailyRevenue(restaurantId, addDays(today, -13), addDays(today, 1)),
    topDishes(restaurantId, addDays(today, -30), undefined, 5),
    db.table.findMany({ where: { restaurantId }, select: { status: true, orders: { where: { status: { in: ["PENDING", "PREPARING", "READY"] } }, select: { id: true } } } }),
    db.order.findMany({ where: { restaurantId, status: { in: ["PENDING", "PREPARING", "READY"] } }, orderBy: { createdAt: "asc" }, take: 6, include: { table: true, items: true } }),
    db.$queryRaw<{ m: number | null }[]>`SELECT AVG(EXTRACT(EPOCH FROM ("readyAt" - "createdAt")) / 60) AS m FROM "Order" WHERE "restaurantId" = ${restaurantId} AND "readyAt" IS NOT NULL AND "createdAt" >= ${week}`,
    db.order.groupBy({ by: ["status"], where: { restaurantId, createdAt: { gte: week }, status: { in: ["COMPLETED", "CANCELLED"] } }, _count: true }),
    db.payment.groupBy({ by: ["method"], where: { order: { restaurantId, createdAt: { gte: week } } }, _sum: { amount: true } }),
  ]);
  const dishes = await db.product.findMany({ where: { restaurantId, name: { in: top.map((x) => x.name) } }, select: { name: true, imageUrl: true } });
  const totalSales = num(all._sum.total);
  const todayRevenue = num(todayAgg._sum.total), yRevenue = num(yAgg._sum.total);
  const done = wk.find((x) => x.status === "COMPLETED")?._count ?? 0, canc = wk.find((x) => x.status === "CANCELLED")?._count ?? 0;
  const cash = num(pays.find((p) => p.method === "CASH")?._sum.amount), card = num(pays.find((p) => p.method === "CARD")?._sum.amount);
  const activeTables = tables.filter((t) => t.status === "OCCUPIED" || t.orders.length).length;
  return {
    totalSales, orderCount: count, todayRevenue, todayOrders: todayAgg._count, avg: all._count ? totalSales / all._count : 0,
    revenueDelta: yRevenue ? ((todayRevenue - yRevenue) / yRevenue) * 100 : null,
    ordersDelta: yAgg._count ? ((todayAgg._count - yAgg._count) / yAgg._count) * 100 : null,
    activeTables, totalTables: tables.length, chart,
    top: top.map((x) => ({ ...x, imageUrl: dishes.find((d) => d.name === x.name)?.imageUrl ?? null })),
    status: statusG.map((s) => ({ status: s.status, count: s._count })),
    kitchen: kitchen.map((o) => ({ id: o.id, code: o.code, status: o.status, table: o.table?.number ?? null, items: o.items.reduce((s, i) => s + i.quantity, 0), createdAt: o.createdAt.toISOString() })),
    kpi: { prepMin: Number(prep[0]?.m ?? 0), completion: done + canc ? (done / (done + canc)) * 100 : 100, occupancy: tables.length ? (activeTables / tables.length) * 100 : 0, cardShare: cash + card ? (card / (cash + card)) * 100 : 0 },
    recent: recent.map((o) => ({ id: o.id, code: o.code, type: o.type, status: o.status, paymentStatus: o.paymentStatus, total: num(o.total), table: o.table?.number ?? null, createdAt: o.createdAt.toISOString(), items: o.items.length, method: o.payments[0]?.method ?? null })),
  };
}
