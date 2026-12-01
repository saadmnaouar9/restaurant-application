import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { ROLE_PERMS } from "@/lib/perms";
import { Shell } from "@/components/shell";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const s = await getSession();
  if (!s) redirect("/login");
  const [r, pendingCount, stock] = await Promise.all([
    db.restaurant.findUnique({ where: { id: s.restaurantId }, select: { name: true, city: true, logoUrl: true } }),
    db.order.count({ where: { restaurantId: s.restaurantId, status: "PENDING" } }),
    db.$queryRaw<{ n: bigint }[]>`SELECT COUNT(*) AS n FROM "Ingredient" WHERE "restaurantId" = ${s.restaurantId} AND stock <= "minStock"`,
  ]);
  return (
    <Shell allowed={ROLE_PERMS[s.role]} user={{ name: s.name, role: s.role }} restaurant={r?.name ?? ""} city={r?.city ?? ""} logoUrl={r?.logoUrl ?? null} pendingCount={pendingCount} lowStock={Number(stock[0]?.n ?? 0)}>
      {children}
    </Shell>
  );
}
