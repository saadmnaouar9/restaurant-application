import { Prisma, type OrderStatus, type OrderType, type PaymentMethod } from "@prisma/client";
import { z } from "zod";
import { db } from "./db";
import { emit } from "./events";
import { computeTotals, r2 } from "./pricing";

export const orderInput = z.object({
  type: z.enum(["DINE_IN", "TAKEAWAY", "DELIVERY"]),
  tableId: z.string().nullish(),
  customerId: z.string().nullish(),
  customerName: z.string().max(120).nullish(),
  customerPhone: z.string().max(40).nullish(),
  deliveryAddress: z.string().max(300).nullish(),
  notes: z.string().max(500).nullish(),
  discount: z.object({ kind: z.enum(["PERCENT", "FIXED"]), value: z.number().min(0) }).nullish(),
  items: z
    .array(
      z.object({
        productId: z.string(),
        quantity: z.number().int().min(1).max(99),
        variationId: z.string().nullish(),
        modifierIds: z.array(z.string()).default([]),
        note: z.string().max(200).nullish(),
      }),
    )
    .min(1, "Order has no items"),
});
export type OrderInput = z.infer<typeof orderInput>;

/** Creates an order; prices are always recomputed from the database, never trusted from the client. */
export async function createOrder(restaurantId: string, userId: string | null, raw: OrderInput) {
  const input = orderInput.parse(raw);
  const order = await db.$transaction(async (tx) => {
    const rest = await tx.restaurant.update({ where: { id: restaurantId }, data: { orderCounter: { increment: 1 } } });
    const products = await tx.product.findMany({
      where: { id: { in: input.items.map((i) => i.productId) }, restaurantId },
      include: { variations: true, category: true, recipe: true, modifierGroups: { include: { group: { include: { options: true } } } } },
    });
    const byId = new Map(products.map((p) => [p.id, p]));
    let subtotal = 0;
    const lines: Prisma.OrderItemCreateWithoutOrderInput[] = [];
    const usage = new Map<string, number>();

    for (const it of input.items) {
      const p = byId.get(it.productId);
      if (!p) throw new Error("Unknown product");
      if (!p.available) throw new Error(`${p.name} is unavailable`);
      let unit = Number(p.price);
      let variationName: string | null = null;
      if (it.variationId) {
        const v = p.variations.find((x) => x.id === it.variationId);
        if (!v) throw new Error("Invalid variation");
        unit += Number(v.priceDelta);
        variationName = v.name;
      }
      const allowed = p.modifierGroups.flatMap((g) => g.group.options);
      const mods = it.modifierIds.map((id) => {
        const m = allowed.find((x) => x.id === id);
        if (!m) throw new Error("Invalid extra");
        return m;
      });
      unit += mods.reduce((s, m) => s + Number(m.price), 0);
      subtotal += unit * it.quantity;
      lines.push({
        product: { connect: { id: p.id } },
        name: p.name,
        station: p.category.station,
        variation: variationName,
        modifiers: mods.length ? mods.map((m) => m.name).join(", ") : null,
        unitPrice: r2(unit),
        quantity: it.quantity,
        note: it.note ?? null,
      });
      for (const r of p.recipe) usage.set(r.ingredientId, (usage.get(r.ingredientId) ?? 0) + Number(r.quantity) * it.quantity);
    }

    if (input.tableId) {
      const t = await tx.table.findFirst({ where: { id: input.tableId, restaurantId } });
      if (!t) throw new Error("Unknown table");
    }
    const totals = computeTotals(r2(subtotal), input.discount, Number(rest.taxRate), rest.taxInclusive);
    const order = await tx.order.create({
      data: {
        restaurantId,
        number: rest.orderCounter,
        code: `${rest.slug.slice(0, 2).toUpperCase()}-${String(rest.orderCounter).padStart(6, "0")}`,
        type: input.type as OrderType,
        tableId: input.type === "DINE_IN" ? input.tableId ?? null : null,
        customerId: input.customerId ?? null,
        userId,
        customerName: input.customerName ?? null,
        customerPhone: input.customerPhone ?? null,
        deliveryAddress: input.type === "DELIVERY" ? input.deliveryAddress ?? null : null,
        notes: input.notes ?? null,
        subtotal: r2(subtotal),
        ...totals,
        items: { create: lines },
        stockDeducted: usage.size > 0,
      },
      include: { items: true },
    });
    if (order.tableId) await tx.table.update({ where: { id: order.tableId }, data: { status: "OCCUPIED" } });
    for (const [ingredientId, qty] of usage) {
      await tx.ingredient.update({ where: { id: ingredientId }, data: { stock: { decrement: qty } } });
      await tx.stockMovement.create({ data: { ingredientId, type: "USAGE", quantity: -qty, orderId: order.id, reason: order.code } });
    }
    return order;
  });
  emit(restaurantId, "order", order.id);
  return order;
}

export async function recordPayment(restaurantId: string, orderId: string, method: PaymentMethod, amount: number, reference?: string | null) {
  if (!(amount > 0)) throw new Error("Amount must be positive");
  const result = await db.$transaction(async (tx) => {
    const o = await tx.order.findFirst({ where: { id: orderId, restaurantId }, include: { payments: true } });
    if (!o) throw new Error("Order not found");
    if (o.status === "CANCELLED") throw new Error("Order is cancelled");
    const paid = o.payments.reduce((s, p) => s + Number(p.amount), 0);
    const due = r2(Number(o.total) - paid);
    if (due <= 0) throw new Error("Order already fully paid");
    if (amount > due + 0.001 && method === "CARD") throw new Error("Card payment cannot exceed the amount due");
    const applied = Math.min(amount, due);
    await tx.payment.create({ data: { orderId, method, amount: r2(applied), reference: reference || null } });
    const nowPaid = r2(paid + applied);
    const full = nowPaid >= Number(o.total) - 0.001;
    await tx.order.update({ where: { id: orderId }, data: { paymentStatus: full ? "PAID" : "PARTIAL" } });
    if (full && o.customerId) {
      const rest = await tx.restaurant.findUnique({ where: { id: restaurantId } });
      const pts = Math.floor(Number(o.total) / Math.max(rest?.loyaltyRate ?? 10, 1));
      if (pts > 0) await tx.customer.update({ where: { id: o.customerId }, data: { points: { increment: pts } } });
    }
    return { due: r2(due - applied), change: r2(amount - applied), full };
  });
  emit(restaurantId, "order", orderId);
  return result;
}

const FLOW: Record<OrderStatus, OrderStatus[]> = {
  PENDING: ["PREPARING", "READY", "CANCELLED"],
  PREPARING: ["READY", "CANCELLED"],
  READY: ["COMPLETED", "PREPARING", "CANCELLED"],
  COMPLETED: [],
  CANCELLED: [],
};

export async function setOrderStatus(restaurantId: string, orderId: string, status: OrderStatus) {
  await db.$transaction(async (tx) => {
    const o = await tx.order.findFirst({ where: { id: orderId, restaurantId }, include: { items: true, payments: true } });
    if (!o) throw new Error("Order not found");
    if (!FLOW[o.status].includes(status)) throw new Error(`Cannot move from ${o.status} to ${status}`);
    if (status === "CANCELLED") {
      if (o.payments.length) throw new Error("Order has recorded payments; it cannot be cancelled");
      if (o.stockDeducted) {
        const moves = await tx.stockMovement.findMany({ where: { orderId, type: "USAGE" } });
        for (const m of moves) {
          await tx.ingredient.update({ where: { id: m.ingredientId }, data: { stock: { increment: -Number(m.quantity) } } });
          await tx.stockMovement.create({ data: { ingredientId: m.ingredientId, type: "ADJUSTMENT", quantity: -Number(m.quantity), orderId, reason: `Cancel ${o.code}` } });
        }
      }
    }
    await tx.order.update({
      where: { id: orderId },
      data: {
        status,
        readyAt: status === "READY" ? new Date() : undefined,
        completedAt: status === "COMPLETED" ? new Date() : undefined,
      },
    });
    await tx.orderItem.updateMany({ where: { orderId }, data: { status } });
    if (o.tableId && (status === "COMPLETED" || status === "CANCELLED")) {
      const others = await tx.order.count({ where: { tableId: o.tableId, id: { not: orderId }, status: { in: ["PENDING", "PREPARING", "READY"] } } });
      if (!others) await tx.table.update({ where: { id: o.tableId }, data: { status: "AVAILABLE" } });
    }
  });
  emit(restaurantId, "order", orderId);
}
