import { db } from "../src/lib/db";
import { createOrder, recordPayment, setOrderStatus } from "../src/lib/orders";
const r = await db.restaurant.findFirstOrThrow();
const p = await db.product.findFirstOrThrow({ where: { name: "Tajine de poulet aux olives" }, include: { variations: true } });
const t = await db.table.findFirstOrThrow({ where: { number: 1 } });
const poulet = () => db.ingredient.findFirstOrThrow({ where: { name: "Poulet" } }).then((i) => Number(i.stock));
const before = await poulet();
const v = p.variations.find((x) => x.name === "Pour 2")!;
const o = await createOrder(r.id, null, { type: "DINE_IN", tableId: t.id, items: [{ productId: p.id, quantity: 2, variationId: v.id, modifierIds: [] }], discount: { kind: "PERCENT", value: 10 } });
console.log("order", o.code, "subtotal", String(o.subtotal), "discount", String(o.discount), "tax", String(o.tax), "total", String(o.total));
console.log("stock poulet", before, "->", await poulet(), "(expected -0.70)");
console.log("table", (await db.table.findUniqueOrThrow({ where: { id: t.id } })).status);
console.log("split 1", await recordPayment(r.id, o.id, "CASH", 100));
try { await recordPayment(r.id, o.id, "CARD", 9999); } catch (e) { console.log("overpay card rejected:", (e as Error).message); }
console.log("split 2", await recordPayment(r.id, o.id, "CARD", Number(o.total) - 100, "AP123"));
try { await recordPayment(r.id, o.id, "CASH", 5); } catch (e) { console.log("double pay rejected:", (e as Error).message); }
try { await setOrderStatus(r.id, o.id, "CANCELLED"); } catch (e) { console.log("cancel paid rejected:", (e as Error).message); }
// cancel flow on a fresh unpaid order restores stock
const o2 = await createOrder(r.id, null, { type: "TAKEAWAY", items: [{ productId: p.id, quantity: 1, modifierIds: [] }] });
const mid = await poulet(); await setOrderStatus(r.id, o2.id, "CANCELLED");
console.log("cancel restores stock:", mid, "->", await poulet());
await setOrderStatus(r.id, o.id, "PREPARING"); await setOrderStatus(r.id, o.id, "READY"); await setOrderStatus(r.id, o.id, "COMPLETED");
console.log("table after complete:", (await db.table.findUniqueOrThrow({ where: { id: t.id } })).status);
await db.$disconnect();
