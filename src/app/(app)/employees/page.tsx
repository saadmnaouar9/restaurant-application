import { requirePage } from "@/lib/auth";
import { db } from "@/lib/db";
import { EmployeesClient } from "./client";

export default async function Employees() {
  const s = await requirePage("employees");
  const [users, att, logs, open] = await Promise.all([
    db.user.findMany({ where: { restaurantId: s.restaurantId }, orderBy: { name: "asc" } }),
    db.attendance.findMany({ where: { user: { restaurantId: s.restaurantId } }, orderBy: { clockIn: "desc" }, take: 40, include: { user: true } }),
    db.activityLog.findMany({ where: { restaurantId: s.restaurantId }, orderBy: { createdAt: "desc" }, take: 40, include: { user: true } }),
    db.attendance.findFirst({ where: { userId: s.userId, clockOut: null } }),
  ]);
  return (
    <EmployeesClient
      me={s.userId} clockedIn={!!open}
      users={users.map((u) => ({ id: u.id, name: u.name, email: u.email, role: u.role, phone: u.phone, active: u.active }))}
      attendance={att.map((a) => ({ id: a.id, name: a.user.name, in: a.clockIn.toISOString(), out: a.clockOut?.toISOString() ?? null }))}
      logs={logs.map((l) => ({ id: l.id, who: l.user?.name ?? "system", action: l.action, detail: l.detail, at: l.createdAt.toISOString() }))}
    />
  );
}
