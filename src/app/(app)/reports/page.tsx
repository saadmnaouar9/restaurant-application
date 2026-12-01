import { requirePage } from "@/lib/auth";
import { db } from "@/lib/db";
import { num } from "@/lib/format";
import { addDays, dailyRevenue, startOfDay, topDishes } from "@/lib/stats";
import { Prisma } from "@prisma/client";
import { ReportsClient } from "./client";

export default async function Reports({ searchParams }: { searchParams: Promise<{ from?: string; to?: string }> }) {
  const s = await requirePage("reports");
  const R = s.restaurantId;
  const sp = await searchParams;
  const parse = (v?: string) => { const d = v ? new Date(v + "T00:00:00") : null; return d && !isNaN(d.getTime()) ? d : null; };
  const from = parse(sp.from) ?? addDays(startOfDay(), -29);
  const to = addDays(parse(sp.to) ?? startOfDay(), 1);
  const paid: Prisma.OrderWhereInput = { restaurantId: R, paymentStatus: "PAID", status: { not: "CANCELLED" }, createdAt: { gte: from, lt: to } };

  const [daily, top, pay, agg, expenses, items, monthly] = await Promise.all([
    dailyRevenue(R, from, to),
    topDishes(R, from, to, 8),
    db.payment.groupBy({ by: ["method"], where: { order: paid }, _sum: { amount: true }, _count: true }),
    db.order.aggregate({ where: paid, _sum: { total: true, tax: true, discount: true }, _count: true }),
    db.expense.findMany({ where: { restaurantId: R, date: { gte: from, lt: to } }, orderBy: { date: "desc" } }),
    db.orderItem.groupBy({ by: ["productId"], where: { order: paid, productId: { not: null } }, _sum: { quantity: true } }),
    db.$queryRaw<{ m: Date; revenue: Prisma.Decimal; orders: bigint }[]>`
      SELECT date_trunc('month', "createdAt") AS m, SUM(total) AS revenue, COUNT(*) AS orders FROM "Order"
      WHERE "restaurantId" = ${R} AND "paymentStatus" = 'PAID' AND status <> 'CANCELLED' AND "createdAt" >= ${addDays(startOfDay(), -365)}
      GROUP BY 1 ORDER BY 1 DESC LIMIT 12`,
  ]);
  const recipes = await db.recipeItem.findMany({ where: { productId: { in: items.map((i) => i.productId!) } }, include: { ingredient: true } });
  const cogs = items.reduce((sum, it) => sum + recipes.filter((r) => r.productId === it.productId).reduce((a, r) => a + num(r.quantity) * num(r.ingredient.costPerUnit), 0) * (it._sum.quantity ?? 0), 0);
  const revenue = num(agg._sum.total), tax = num(agg._sum.tax);
  const expTotal = expenses.reduce((a, e) => a + num(e.amount), 0);

  return (
    <ReportsClient
      from={from.toISOString().slice(0, 10)} to={addDays(to, -1).toISOString().slice(0, 10)}
      daily={daily} top={top} orders={agg._count} discounts={num(agg._sum.discount)}
      payments={pay.map((p) => ({ method: p.method, amount: num(p._sum.amount), count: p._count }))}
      monthly={monthly.map((m) => ({ label: new Date(m.m).toLocaleDateString("en-GB", { month: "short", year: "2-digit" }), revenue: num(m.revenue), orders: Number(m.orders) }))}
      pl={{ revenue, tax, net: revenue - tax, cogs, expenses: expTotal, profit: revenue - tax - cogs - expTotal }}
      expenses={expenses.map((e) => ({ id: e.id, label: e.label, category: e.category, amount: num(e.amount), date: e.date.toISOString() }))}
    />
  );
}
