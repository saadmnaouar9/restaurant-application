import { requirePage } from "@/lib/auth";
import { db } from "@/lib/db";
import { num } from "@/lib/format";
import { ProductsClient } from "./client";

export default async function Products() {
  const s = await requirePage("products");
  const R = s.restaurantId;
  const [categories, products, groups, ingredients] = await Promise.all([
    db.category.findMany({ where: { restaurantId: R }, orderBy: { sort: "asc" } }),
    db.product.findMany({ where: { restaurantId: R }, orderBy: { name: "asc" }, include: { variations: true, modifierGroups: true, recipe: { include: { ingredient: true } } } }),
    db.modifierGroup.findMany({ where: { restaurantId: R }, include: { options: true } }),
    db.ingredient.findMany({ where: { restaurantId: R }, orderBy: { name: "asc" } }),
  ]);
  return (
    <ProductsClient
      categories={categories.map((c) => ({ id: c.id, name: c.name, nameAr: c.nameAr, nameEn: c.nameEn, station: c.station }))}
      groups={groups.map((g) => ({ id: g.id, name: g.name, options: g.options.map((o) => ({ name: o.name, price: num(o.price) })) }))}
      ingredients={ingredients.map((i) => ({ id: i.id, name: i.name, unit: i.unit, cost: num(i.costPerUnit) }))}
      products={products.map((p) => ({
        id: p.id, name: p.name, nameAr: p.nameAr, nameEn: p.nameEn, description: p.description, categoryId: p.categoryId, price: num(p.price), imageUrl: p.imageUrl, available: p.available,
        variations: p.variations.map((v) => ({ name: v.name, priceDelta: num(v.priceDelta) })),
        groupIds: p.modifierGroups.map((g) => g.groupId),
        recipe: p.recipe.map((r) => ({ ingredientId: r.ingredientId, quantity: num(r.quantity) })),
        cost: p.recipe.reduce((s, r) => s + num(r.quantity) * num(r.ingredient.costPerUnit), 0),
      }))}
    />
  );
}
