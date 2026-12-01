import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { dishImage } from "./dish-images";

const db = new PrismaClient();
// table centres, in % of the floor plan (matches the design reference)
const REF_POS: [number, number][] = [[14, 13], [36, 11], [63, 13], [87, 13], [8, 44], [36, 44], [62, 44], [88, 44], [12, 76], [36, 76], [62, 76], [88, 76]];
const rnd = (a: number, b: number) => Math.floor(Math.random() * (b - a + 1)) + a;
const pick = <T,>(a: T[]) => a[rnd(0, a.length - 1)];
const r2 = (n: number) => Math.round(n * 100) / 100;

async function main() {
  // wipe (development seed only)
  await db.$transaction([
    db.payment.deleteMany(), db.orderItem.deleteMany(), db.order.deleteMany(), db.reservation.deleteMany(),
    db.stockMovement.deleteMany(), db.purchaseItem.deleteMany(), db.purchaseOrder.deleteMany(), db.recipeItem.deleteMany(),
    db.ingredient.deleteMany(), db.supplier.deleteMany(), db.productModifierGroup.deleteMany(), db.modifier.deleteMany(),
    db.modifierGroup.deleteMany(), db.variation.deleteMany(), db.product.deleteMany(), db.category.deleteMany(),
    db.table.deleteMany(), db.customer.deleteMany(), db.expense.deleteMany(), db.activityLog.deleteMany(),
    db.attendance.deleteMany(), db.user.deleteMany(), db.restaurant.deleteMany(),
  ]);

  const rest = await db.restaurant.create({
    data: {
      name: "Dar Zitoun", slug: "dar-zitoun", city: "Marrakech", address: "12 Rue de la Kasbah, Marrakech",
      phone: "+212 524 38 12 34", email: "contact@darzitoun.ma", currency: "MAD", taxRate: 10, defaultLocale: "fr",
      openingHours: Object.fromEntries(["mon","tue","wed","thu","fri","sat","sun"].map((d) => [d, { open: "11:00", close: "23:00", closed: false }])),
      receiptHeader: "Dar Zitoun — Cuisine marocaine", receiptFooter: "Merci de votre visite · شكراً لزيارتكم",
    },
  });
  const R = rest.id;

  const pw = await bcrypt.hash("demo1234", 10);
  const users = await Promise.all(
    [
      ["Yassine Alaoui", "owner@restoflow.dev", "OWNER"],
      ["Salma Bennani", "manager@restoflow.dev", "MANAGER"],
      ["Omar Idrissi", "cashier@restoflow.dev", "CASHIER"],
      ["Hassan Tazi", "kitchen@restoflow.dev", "KITCHEN"],
      ["Imane El Fassi", "waiter@restoflow.dev", "WAITER"],
    ].map(([name, email, role]) => db.user.create({ data: { restaurantId: R, name, email, role: role as never, passwordHash: pw } })),
  );
  const cashier = users[2];

  // categories
  const cat: Record<string, string> = {};
  for (const [i, [key, name, ar, en, station]] of ([
    ["starters", "Entrées", "المقبلات", "Starters", "KITCHEN"],
    ["tajines", "Tajines & Couscous", "الطواجن والكسكس", "Tajines & Couscous", "KITCHEN"],
    ["grills", "Grillades", "المشويات", "Grills", "GRILL"],
    ["drinks", "Boissons", "المشروبات", "Drinks", "BAR"],
    ["desserts", "Desserts", "الحلويات", "Desserts", "DESSERT"],
  ] as const).entries()) {
    cat[key] = (await db.category.create({ data: { restaurantId: R, name, nameAr: ar, nameEn: en, station, sort: i } })).id;
  }

  // modifier groups
  const extras = await db.modifierGroup.create({
    data: { restaurantId: R, name: "Suppléments", options: { create: [{ name: "Fromage fondu", price: 8 }, { name: "Harissa", price: 0 }, { name: "Pain supplémentaire", price: 3 }, { name: "Œuf", price: 5 }] } },
  });
  const sugar = await db.modifierGroup.create({
    data: { restaurantId: R, name: "Sucre", options: { create: [{ name: "Sans sucre", price: 0 }, { name: "Sucre en plus", price: 0 }] } },
  });

  type P = [string, string, string, string, number, string, string, { v?: [string, number][]; g?: string[]; r?: [string, number][] }?];
  const prodsDef: P[] = [
    ["starters", "Zaalouk", "زعلوك", "Smoked aubergine & tomato salad", 35, "🍆", "Aubergines fumées, tomates, ail, cumin.", { r: [["Aubergine", 0.25], ["Tomate", 0.15]] }],
    ["starters", "Briouates au fromage", "بريوات بالجبن", "Cheese briouates", 40, "🥟", "Feuilles croustillantes, fromage frais, miel.", { r: [["Fromage", 0.08], ["Farine", 0.05]], g: ["Suppléments"] }],
    ["starters", "Harira", "حريرة", "Traditional harira soup", 28, "🍲", "Soupe traditionnelle tomate, lentilles, pois chiches.", { r: [["Tomate", 0.1], ["Lentilles", 0.05]] }],
    ["starters", "Salade marocaine", "سلطة مغربية", "Moroccan salad", 30, "🥗", "Tomates, concombres, oignons, persil.", { r: [["Tomate", 0.15]] }],
    ["tajines", "Tajine de poulet aux olives", "طاجين الدجاج بالزيتون", "Chicken tajine with olives", 85, "🍗", "Poulet fermier, olives violettes, citron confit.", { v: [["Individuel", 0], ["Pour 2", 70]], r: [["Poulet", 0.35], ["Olives", 0.05], ["Oignon", 0.1]] }],
    ["tajines", "Tajine d'agneau aux pruneaux", "طاجين لحم بالبرقوق", "Lamb tajine with prunes", 110, "🥘", "Agneau confit, pruneaux, amandes grillées.", { v: [["Individuel", 0], ["Pour 2", 90]], r: [["Agneau", 0.3], ["Oignon", 0.1]] }],
    ["tajines", "Couscous royal", "كسكس ملكي", "Royal couscous", 120, "🍛", "Semoule, agneau, poulet, merguez, 7 légumes.", { v: [["Individuel", 0], ["Pour 2", 100]], r: [["Semoule", 0.2], ["Agneau", 0.15], ["Poulet", 0.15], ["Oignon", 0.1]] }],
    ["tajines", "Couscous aux légumes", "كسكس بالخضر", "Vegetable couscous", 75, "🥕", "Semoule fine et légumes de saison.", { r: [["Semoule", 0.2], ["Oignon", 0.1]] }],
    ["tajines", "Pastilla au poulet", "بسطيلة بالدجاج", "Chicken pastilla", 95, "🥧", "Feuilleté sucré-salé, amandes, cannelle.", { r: [["Poulet", 0.2], ["Farine", 0.1]] }],
    ["grills", "Brochettes de bœuf", "شواء لحم البقر", "Beef skewers", 90, "🍢", "Brochettes marinées, grillées au charbon.", { g: ["Suppléments"], r: [["Bœuf", 0.25]] }],
    ["grills", "Kefta grillée", "كفتة مشوية", "Grilled kefta", 80, "🍖", "Viande hachée épicée, persil, oignon.", { g: ["Suppléments"], r: [["Bœuf", 0.22], ["Oignon", 0.05]] }],
    ["grills", "Poulet rôti", "دجاج محمر", "Roast chicken", 85, "🍗", "Demi-poulet mariné au citron et herbes.", { v: [["Demi", 0], ["Entier", 70]], r: [["Poulet", 0.5]] }],
    ["grills", "Merguez maison", "مرقاز", "House merguez", 70, "🌭", "Saucisses épicées faites maison.", { r: [["Agneau", 0.2]] }],
    ["drinks", "Thé à la menthe", "أتاي بالنعناع", "Mint tea", 15, "🍵", "Thé vert, menthe fraîche.", { v: [["Verre", 0], ["Théière", 15]], g: ["Sucre"], r: [["Menthe", 0.02]] }],
    ["drinks", "Jus d'orange pressé", "عصير البرتقال", "Fresh orange juice", 25, "🍊", "Oranges pressées minute.", { v: [["Petit", 0], ["Grand", 8]], r: [["Orange", 0.4]] }],
    ["drinks", "Café noir", "قهوة سوداء", "Black coffee", 14, "☕", "Café arabica.", {}],
    ["drinks", "Eau minérale 50cl", "ماء معدني", "Mineral water", 10, "💧", "Sidi Ali 50cl.", {}],
    ["drinks", "Limonade menthe", "ليموناضة بالنعناع", "Mint lemonade", 28, "🍋", "Citron frais, menthe.", { r: [["Menthe", 0.02]] }],
    ["desserts", "Pastilla au lait", "بسطيلة بالحليب", "Milk pastilla", 45, "🍮", "Crème légère, amandes, fleur d'oranger.", { r: [["Farine", 0.05]] }],
    ["desserts", "Salade d'oranges à la cannelle", "سلطة البرتقال", "Cinnamon oranges", 30, "🍊", "Oranges fraîches, cannelle.", { r: [["Orange", 0.3]] }],
    ["desserts", "Assiette de pâtisseries", "حلويات مغربية", "Pastry plate", 40, "🍪", "Cornes de gazelle, ghriba, chebakia.", {}],
  ];
  const ingNames: [string, string, number, number, number][] = [
    ["Aubergine", "kg", 25, 8, 9], ["Tomate", "kg", 40, 10, 6], ["Fromage", "kg", 6, 3, 80], ["Farine", "kg", 30, 10, 8],
    ["Lentilles", "kg", 12, 4, 14], ["Poulet", "kg", 45, 15, 32], ["Olives", "kg", 8, 3, 25], ["Oignon", "kg", 30, 8, 5],
    ["Agneau", "kg", 28, 10, 130], ["Semoule", "kg", 40, 12, 12], ["Bœuf", "kg", 22, 8, 105], ["Menthe", "kg", 4, 1, 40], ["Orange", "kg", 35, 10, 7],
  ];
  const sup1 = await db.supplier.create({ data: { restaurantId: R, name: "Marché Central Marrakech", phone: "+212 661 00 11 22", email: "ventes@marchecentral.ma" } });
  const sup2 = await db.supplier.create({ data: { restaurantId: R, name: "Boucherie Atlas", phone: "+212 662 33 44 55" } });
  const ing: Record<string, string> = {};
  for (const [name, unit, stock, min, cost] of ingNames) {
    ing[name] = (await db.ingredient.create({ data: { restaurantId: R, name, unit, stock, minStock: min, costPerUnit: cost, supplierId: ["Poulet", "Agneau", "Bœuf"].includes(name) ? sup2.id : sup1.id } })).id;
  }
  // make one item low for a live alert
  await db.ingredient.update({ where: { id: ing["Fromage"] }, data: { stock: 2.4 } });

  const products: { id: string; price: number; name: string; station: string }[] = [];
  for (const [c, name, ar, en, price, emoji, desc, extra] of prodsDef) {
    const p = await db.product.create({
      data: {
        restaurantId: R, categoryId: cat[c], name, nameAr: ar, nameEn: en, price, imageUrl: dishImage(name), description: `${emoji} ${desc}`,
        variations: extra?.v ? { create: extra.v.map(([n, d]) => ({ name: n, priceDelta: d })) } : undefined,
        recipe: extra?.r ? { create: extra.r.map(([n, q]) => ({ ingredientId: ing[n], quantity: q })) } : undefined,
      },
    });
    for (const g of extra?.g ?? []) await db.productModifierGroup.create({ data: { productId: p.id, groupId: g === "Sucre" ? sugar.id : extras.id } });
    products.push({ id: p.id, price, name, station: c === "grills" ? "GRILL" : c === "drinks" ? "BAR" : c === "desserts" ? "DESSERT" : "KITCHEN" });
  }
  await db.product.updateMany({ where: { name: "Merguez maison" }, data: { available: false } });

  // tables
  const tables = [];
  for (let n = 1; n <= 12; n++) {
    tables.push(await db.table.create({ data: { restaurantId: R, number: n, seats: n % 3 === 0 ? 6 : n % 2 === 0 ? 4 : 2, zone: n <= 8 ? "Salle" : "Terrasse", x: REF_POS[n - 1][0], y: REF_POS[n - 1][1] } }));
  }
  const tomorrow = new Date(Date.now() + 86400000); tomorrow.setHours(20, 0, 0, 0);
  await db.reservation.create({ data: { restaurantId: R, tableId: tables[5].id, name: "Famille Berrada", phone: "+212 600 11 22 33", guests: 6, at: tomorrow } });

  // customers
  const customers = await Promise.all(
    [["Karim Lahlou", "+212 661 12 34 56"], ["Nadia Chraibi", "+212 662 23 45 67"], ["Mehdi Zouiten", "+212 663 34 56 78"], ["Sofia Amrani", "+212 664 45 67 89"], ["John Smith", "+44 7700 900123"], ["Marie Dubois", "+33 6 12 34 56 78"]]
      .map(([name, phone]) => db.customer.create({ data: { restaurantId: R, name, phone, email: `${name.split(" ")[0].toLowerCase()}@example.com` } })),
  );

  // 30 days of history (direct inserts, already completed and paid)
  let counter = 0;
  for (let d = 30; d >= 0; d--) {
    const count = d === 0 ? rnd(8, 14) : rnd(14, 34) + (new Date(Date.now() - d * 86400000).getDay() % 6 === 5 ? 10 : 0);
    for (let k = 0; k < count; k++) {
      const at = new Date(); at.setDate(at.getDate() - d); at.setHours(d === 0 ? rnd(8, Math.max(8, at.getHours() - 1)) : rnd(11, 22), rnd(0, 59), 0, 0);
      if (at > new Date()) continue;
      counter++;
      const type = pick(["DINE_IN", "DINE_IN", "DINE_IN", "TAKEAWAY", "DELIVERY"] as const);
      const lines = Array.from({ length: rnd(1, 4) }, () => ({ p: pick(products.filter((x) => x.name !== "Merguez maison")), q: rnd(1, 3) }));
      const subtotal = r2(lines.reduce((s, l) => s + l.p.price * l.q, 0));
      const tax = r2((subtotal * 10) / 100);
      const total = r2(subtotal + tax);
      const cust = Math.random() < 0.3 ? pick(customers) : null;
      await db.order.create({
        data: {
          restaurantId: R, number: counter, code: `DA-${String(counter).padStart(6, "0")}`, type, status: "COMPLETED", paymentStatus: "PAID",
          tableId: type === "DINE_IN" ? pick(tables).id : null, customerId: cust?.id, userId: cashier.id, subtotal, tax, total,
          createdAt: at, completedAt: new Date(at.getTime() + 35 * 60000), readyAt: new Date(at.getTime() + 20 * 60000),
          items: { create: lines.map((l) => ({ productId: l.p.id, name: l.p.name, station: l.p.station, unitPrice: l.p.price, quantity: l.q, status: "COMPLETED" as const })) },
          payments: { create: [{ method: Math.random() < 0.55 ? "CASH" : "CARD", amount: total, createdAt: at }] },
        },
      });
    }
  }
  await db.restaurant.update({ where: { id: R }, data: { orderCounter: counter } });
  for (const c of customers) {
    const spent = await db.order.aggregate({ where: { customerId: c.id }, _sum: { total: true } });
    await db.customer.update({ where: { id: c.id }, data: { points: Math.floor(Number(spent._sum.total ?? 0) / 10) } });
  }

  // live orders created through the real order service
  const { createOrder } = await import("../src/lib/orders");
  const pickP = (n: string) => products.find((p) => p.name === n)!.id;
  const live: [number, string[], "PREPARING" | "PENDING"][] = [
    [2, ["Tajine de poulet aux olives", "Thé à la menthe"], "PREPARING"],
    [5, ["Couscous royal", "Harira", "Jus d'orange pressé"], "PREPARING"],
    [7, ["Brochettes de bœuf", "Zaalouk"], "PENDING"],
    [9, ["Kefta grillée", "Limonade menthe"], "PENDING"],
  ];
  for (const [n, names, st] of live) {
    const o = await createOrder(R, cashier.id, { type: "DINE_IN", tableId: tables[n - 1].id, items: names.map((x) => ({ productId: pickP(x), quantity: 1, modifierIds: [] })) });
    if (st === "PREPARING") await db.order.update({ where: { id: o.id }, data: { status: "PREPARING", items: undefined } });
  }

  // expenses (last 3 months)
  for (let m = 0; m < 3; m++) {
    const d = new Date(); d.setMonth(d.getMonth() - m, 1);
    for (const [label, category, amount] of [["Loyer", "Loyer", 12000], ["Électricité & eau", "Charges", 3200], ["Salaires", "Personnel", 28000], ["Gaz", "Charges", 1400]] as const)
      await db.expense.create({ data: { restaurantId: R, label, category, amount: amount + rnd(-200, 200), date: d } });
  }

  // purchase order
  const po = await db.purchaseOrder.create({
    data: { restaurantId: R, supplierId: sup1.id, status: "ORDERED", total: 25 * 80, items: { create: [{ ingredientId: ing["Fromage"], quantity: 25, unitCost: 80 }] } },
  });
  void po;

  // attendance
  for (const u of users) {
    for (let d = 1; d <= 5; d++) {
      const inn = new Date(); inn.setDate(inn.getDate() - d); inn.setHours(10, rnd(0, 20), 0, 0);
      await db.attendance.create({ data: { userId: u.id, clockIn: inn, clockOut: new Date(inn.getTime() + 8 * 3600000) } });
    }
  }
  await db.activityLog.create({ data: { restaurantId: R, userId: users[0].id, action: "seed", detail: "Sample data loaded" } });

  console.log(`Seeded ${counter} historical orders. Login: owner@restoflow.dev / demo1234`);
}

main().finally(() => db.$disconnect());
