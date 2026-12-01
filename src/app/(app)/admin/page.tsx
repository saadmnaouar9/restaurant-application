import { requirePage } from "@/lib/auth";
import { db } from "@/lib/db";
import { getT } from "@/lib/i18n-server";
import { ROLE_PERMS, type Module } from "@/lib/perms";
import { PageHeader, Badge } from "@/components/ui";

const MODS: Module[] = ["dashboard", "pos", "kitchen", "orders", "tables", "products", "menu", "inventory", "customers", "employees", "reports", "settings", "admin"];

export default async function Admin() {
  const s = await requirePage("admin");
  const { t } = await getT();
  const isSuper = s.role === "SUPER_ADMIN";
  const [restaurants, logs, counts] = await Promise.all([
    db.restaurant.findMany({ where: isSuper ? {} : { id: s.restaurantId }, include: { _count: { select: { users: true, orders: true, products: true, tables: true } } } }),
    db.activityLog.findMany({ where: { restaurantId: s.restaurantId }, orderBy: { createdAt: "desc" }, take: 50, include: { user: true } }),
    Promise.all([db.user.count({ where: { restaurantId: s.restaurantId, active: true } }), db.order.count({ where: { restaurantId: s.restaurantId, status: { in: ["PENDING", "PREPARING", "READY"] } } }), db.ingredient.count({ where: { restaurantId: s.restaurantId } })]),
  ]);
  return (
    <>
      <PageHeader title={t("nav.admin")} sub="Restaurants, role permissions and activity monitoring" />
      <div className="grid gap-4 md:grid-cols-3">
        {[["Active staff accounts", counts[0]], ["Open orders right now", counts[1]], ["Tracked ingredients", counts[2]]].map(([l, v]) => <div key={l} className="card p-5"><p className="text-xs font-semibold uppercase text-muted">{l}</p><p className="mt-2 text-3xl font-bold">{v}</p></div>)}
      </div>
      <section className="card mt-4 overflow-x-auto">
        <h2 className="p-5 pb-2 font-semibold">Restaurants</h2>
        <table className="tbl"><thead><tr><th>{t("common.name")}</th><th>Currency</th><th>Staff</th><th>Dishes</th><th>Tables</th><th>Orders</th></tr></thead><tbody>
          {restaurants.map((r) => <tr key={r.id}><td className="font-semibold">{r.name}<div className="text-xs font-normal text-muted">/m/{r.slug}</div></td><td>{r.currency}</td><td>{r._count.users}</td><td>{r._count.products}</td><td>{r._count.tables}</td><td>{r._count.orders}</td></tr>)}
        </tbody></table>
      </section>
      <section className="card mt-4 overflow-x-auto">
        <h2 className="p-5 pb-2 font-semibold">Role permissions</h2>
        <table className="tbl"><thead><tr><th>Role</th>{MODS.map((m) => <th key={m} className="text-center">{m}</th>)}</tr></thead><tbody>
          {(Object.keys(ROLE_PERMS) as (keyof typeof ROLE_PERMS)[]).map((r) => <tr key={r}><td className="font-semibold">{r}</td>{MODS.map((m) => <td key={m} className="text-center">{ROLE_PERMS[r].includes(m) ? <span className="text-ok">●</span> : <span className="text-stone-300">○</span>}</td>)}</tr>)}
        </tbody></table>
        <p className="p-4 pt-2 text-xs text-muted">Permissions are enforced on the server for every page and every action. Change a staff member&apos;s role in Employees.</p>
      </section>
      <section className="card mt-4 overflow-x-auto">
        <h2 className="p-5 pb-2 font-semibold">Activity monitoring</h2>
        <table className="tbl"><thead><tr><th>{t("common.date")}</th><th>User</th><th>Action</th><th>Detail</th></tr></thead><tbody>
          {logs.map((l) => <tr key={l.id}><td className="text-muted">{l.createdAt.toLocaleString()}</td><td className="font-semibold">{l.user?.name ?? "system"}</td><td><Badge>{l.action}</Badge></td><td className="text-muted">{l.detail}</td></tr>)}
        </tbody></table>
      </section>
    </>
  );
}
