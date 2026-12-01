export type Role = "SUPER_ADMIN" | "OWNER" | "MANAGER" | "CASHIER" | "KITCHEN" | "WAITER";
export type Module =
  | "dashboard" | "pos" | "kitchen" | "menu" | "tables" | "orders" | "inventory"
  | "products" | "customers" | "employees" | "reports" | "settings" | "admin";

const ALL: Module[] = ["dashboard","pos","kitchen","menu","tables","orders","inventory","products","customers","employees","reports","settings","admin"];

export const ROLE_PERMS: Record<Role, Module[]> = {
  SUPER_ADMIN: ALL,
  OWNER: ALL,
  MANAGER: ["dashboard","pos","kitchen","menu","tables","orders","inventory","products","customers","employees","reports"],
  CASHIER: ["dashboard","pos","orders","tables","customers"],
  WAITER: ["pos","tables","orders","customers"],
  KITCHEN: ["kitchen","orders"],
};
export const can = (role: Role, m: Module) => ROLE_PERMS[role]?.includes(m) ?? false;
export const homeFor = (role: Role): string =>
  can(role, "dashboard") ? "/dashboard" : can(role, "pos") ? "/pos" : "/kitchen";
