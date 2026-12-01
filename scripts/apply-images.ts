import { PrismaClient } from "@prisma/client";
import { dishImage } from "../prisma/dish-images";
const db = new PrismaClient();
async function main() {
  let n = 0;
  for (const p of await db.product.findMany({ select: { id: true, name: true, imageUrl: true } })) {
    const url = dishImage(p.name);
    if (url && !p.imageUrl) { await db.product.update({ where: { id: p.id }, data: { imageUrl: url } }); n++; }
  }
  console.log("images linked:", n);
}
main().finally(() => db.$disconnect());
