"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { BarChart3, Bell, BookOpen, CheckCircle2, ChefHat, ChevronDown, Clock, Plus, ClipboardList, LayoutDashboard, LogOut, Menu, Package, Search, Settings, ShieldCheck, ShoppingCart, Soup, Table2, Users, UserCog, X } from "lucide-react";
import { logout } from "@/actions/auth";
import { useT } from "./i18n-client";
import { LanguageSwitcher } from "./language-switcher";
import { cx } from "./ui";

const NAV = [
  { m: "dashboard", href: "/dashboard", icon: LayoutDashboard },
  { m: "pos", href: "/pos", icon: ShoppingCart },
  { m: "kitchen", href: "/kitchen", icon: ChefHat },
  { m: "orders", href: "/orders", icon: ClipboardList },
  { m: "tables", href: "/tables", icon: Table2 },
  { m: "products", href: "/products", icon: Soup },
  { m: "menu", href: "/menu-qr", icon: BookOpen },
  { m: "inventory", href: "/inventory", icon: Package },
  { m: "customers", href: "/customers", icon: Users },
  { m: "employees", href: "/employees", icon: UserCog },
  { m: "reports", href: "/reports", icon: BarChart3 },
  { m: "settings", href: "/settings", icon: Settings },
  { m: "admin", href: "/admin", icon: ShieldCheck },
] as const;

const HX = {
  fr: { search: "Rechercher une commande…", newOrder: "Nouvelle commande", notif: "Notifications", caught: "Tout est à jour", live: "En direct", offline: "Hors ligne", settings: "Paramètres", pending: (n: number) => `${n} commande${n > 1 ? "s" : ""} en attente`, low: (n: number) => `${n} ingrédient${n > 1 ? "s" : ""} en stock bas`, pendingSub: "À démarrer en cuisine", lowSub: "À réapprovisionner" },
  en: { search: "Search orders…", newOrder: "New order", notif: "Notifications", caught: "You are all caught up", live: "Live", offline: "Offline", settings: "Settings", pending: (n: number) => `${n} order${n > 1 ? "s" : ""} waiting`, low: (n: number) => `${n} ingredient${n > 1 ? "s" : ""} running low`, pendingSub: "Waiting for the kitchen", lowSub: "Time to restock" },
  ar: { search: "ابحث عن طلب…", newOrder: "طلب جديد", notif: "الإشعارات", caught: "لا شيء جديد", live: "مباشر", offline: "غير متصل", settings: "الإعدادات", pending: (n: number) => `${n} طلبات قيد الانتظار`, low: (n: number) => `${n} مكونات منخفضة`, pendingSub: "بانتظار المطبخ", lowSub: "حان وقت التزويد" },
} as const;

/** closes a popover when clicking outside or pressing Escape */
function useDismiss(ref: React.RefObject<HTMLElement | null>, open: boolean, close: () => void) {
  useEffect(() => {
    if (!open) return;
    const down = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) close(); };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") close(); };
    document.addEventListener("mousedown", down); document.addEventListener("keydown", key);
    return () => { document.removeEventListener("mousedown", down); document.removeEventListener("keydown", key); };
  }, [open, ref, close]);
}

export function Shell({ children, allowed, user, restaurant, city, logoUrl, pendingCount, lowStock }: {
  children: React.ReactNode; allowed: string[]; user: { name: string; role: string }; restaurant: string; city: string; logoUrl: string | null; pendingCount: number; lowStock: number;
}) {
  const { t, locale } = useT();
  const path = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [live, setLive] = useState(false);
  const [bellOpen, setBellOpen] = useState(false);
  const [userOpen, setUserOpen] = useState(false);
  const bellRef = useRef<HTMLDivElement>(null);
  const userRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  useDismiss(bellRef, bellOpen, () => setBellOpen(false));
  useDismiss(userRef, userOpen, () => setUserOpen(false));
  // "/" or Ctrl/Cmd+K focuses the search box
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement, typing = ["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName) || el.isContentEditable;
      if ((e.key === "/" && !typing) || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k")) { e.preventDefault(); searchRef.current?.focus(); searchRef.current?.select(); }
    };
    window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k);
  }, []);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  // Live updates: any order/stock event refreshes server data on the current page.
  useEffect(() => {
    const es = new EventSource("/api/events");
    es.onopen = () => setLive(true); es.onerror = () => setLive(false);
    es.onmessage = () => { clearTimeout(timer.current); timer.current = setTimeout(() => router.refresh(), 250); };
    return () => es.close();
  }, [router]);
  useEffect(() => setOpen(false), [path]);

  const items = NAV.filter((n) => allowed.includes(n.m));
  const current = items.find((n) => path === n.href || path.startsWith(n.href + "/"));
  const alerts = pendingCount + lowStock;
  const canOrders = allowed.includes("orders");

  const sidebar = (
    <div className="flex h-full flex-col text-emerald-50/70">
      <div className="px-4 pt-5 pb-4">
        <div className="px-1"><img src="/logo.png" alt="RestoFlow — Manage · Serve · Grow" className="h-12 w-auto max-w-full object-contain object-left" /></div>
        <div className="mt-5 flex items-center gap-3 rounded-2xl bg-white/[0.07] p-3 ring-1 ring-white/10">
          <div className="grid h-10 w-10 shrink-0 place-items-center overflow-hidden rounded-xl bg-white/15 font-bold text-white">{logoUrl ? <img src={logoUrl} alt="" className="h-full w-full object-cover" /> : restaurant.charAt(0)}</div>
          <div className="min-w-0"><p className="truncate text-sm font-semibold text-white">{restaurant}</p><p className="truncate text-xs text-emerald-100/60">{city || "Workspace"}</p></div>
        </div>
      </div>
      <nav className="scroll-thin flex-1 space-y-1 overflow-y-auto px-3 py-1">
        {items.map((n) => {
          const active = n === current;
          return (
            <Link key={n.href} href={n.href} className={cx("group relative flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors", active ? "text-white" : "hover:bg-white/[0.06] hover:text-white")}>
              {active && <motion.span layoutId="nav-active" className="absolute inset-0 rounded-xl bg-linear-to-r from-brand to-brand-600 shadow-lg shadow-black/20" transition={{ type: "spring", damping: 30, stiffness: 400 }} />}
              <n.icon size={18} className={cx("relative transition-transform group-hover:scale-110", active && "text-white")} /><span className="relative">{t(`nav.${n.m}`)}</span>
              {n.m === "kitchen" && pendingCount > 0 && <span className="relative ms-auto rounded-full bg-white px-2 text-[11px] font-bold text-forest">{pendingCount}</span>}
            </Link>
          );
        })}
      </nav>
      <div className="p-4">
        <LanguageSwitcher mode="segmented" tone="dark" />
      </div>
    </div>
  );

  return (
    <div className="stage min-h-screen lg:flex lg:gap-2 lg:p-3">
      <aside className="no-print sticky top-3 hidden h-[calc(100vh-1.5rem)] w-64 shrink-0 lg:block">{sidebar}</aside>
      <div className="no-print sticky top-0 z-30 flex items-center justify-between bg-forest px-4 py-3 text-white lg:hidden">
        <button onClick={() => setOpen(true)} className="rounded-lg p-1.5" aria-label="Menu"><Menu /></button>
        <img src="/logo.png" alt="RestoFlow" className="h-9 w-auto" />
        {canOrders ? <Link href="/orders?status=PENDING" className="relative p-1.5"><Bell size={20} />{alerts > 0 && <span className="absolute -end-0.5 -top-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-brand px-1 text-[10px] font-bold">{alerts}</span>}</Link> : <span className="w-8" />}
      </div>
      <AnimatePresence>
        {open && (
          <motion.div className="fixed inset-0 z-40 lg:hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <div className="absolute inset-0 bg-black/50" onClick={() => setOpen(false)} />
            <motion.div className="stage absolute inset-y-0 start-0 w-72" initial={{ x: locale === "ar" ? 300 : -300 }} animate={{ x: 0 }} exit={{ x: locale === "ar" ? 300 : -300 }} transition={{ type: "tween", duration: 0.2 }}>
              <button onClick={() => setOpen(false)} className="absolute end-3 top-4 z-10 rounded-lg p-1 text-white"><X size={18} /></button>
              {sidebar}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="workspace min-w-0 flex-1 overflow-hidden rounded-t-[1.75rem] lg:rounded-[1.75rem]">
        <header className="no-print relative z-20 flex h-[4.5rem] items-center gap-3 border-b border-line/70 bg-white/80 px-4 backdrop-blur-xl md:gap-4 md:px-8">
          {/* page identity */}
          <div className="hidden shrink-0 items-center gap-3 xl:flex">
            {current && <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-brand-50 text-brand-600"><current.icon size={19} /></span>}
            <div className="min-w-0">
              <p className="truncate text-[0.95rem] leading-tight font-extrabold">{current ? t(`nav.${current.m}`) : ""}</p>
              <p className="truncate text-xs text-muted capitalize" suppressHydrationWarning>{new Intl.DateTimeFormat(locale === "ar" ? "ar-MA" : locale === "en" ? "en-GB" : "fr-FR", { weekday: "long", day: "numeric", month: "long" }).format(new Date())}</p>
            </div>
          </div>

          {/* search */}
          {canOrders && (
            <form action="/orders" className="group relative mx-auto w-full min-w-0 max-w-md flex-1">
              <Search size={17} className="pointer-events-none absolute start-4 top-1/2 -translate-y-1/2 text-muted transition-colors group-focus-within:text-brand-600" />
              <input ref={searchRef} name="q" value={q} onChange={(e) => setQ(e.target.value)} autoComplete="off" placeholder={HX[locale].search}
                className="h-11 w-full rounded-full border border-line bg-paper/80 ps-11 pe-14 text-sm font-medium outline-none transition placeholder:font-normal placeholder:text-stone-400 focus:border-brand focus:bg-white focus:shadow-[0_8px_24px_-12px_rgba(18,160,109,.5)] focus:ring-4 focus:ring-brand/15" />
              <kbd className="pointer-events-none absolute end-3 top-1/2 hidden -translate-y-1/2 rounded-md border border-line bg-white px-1.5 py-0.5 font-mono text-[11px] font-semibold text-muted shadow-sm group-focus-within:hidden sm:block">/</kbd>
            </form>
          )}

          <div className={cx("flex items-center gap-2 md:gap-2.5", !canOrders && "ms-auto")}>
            {/* live connection */}
            <span title={live ? HX[locale].live : HX[locale].offline} className={cx("hidden items-center gap-2 rounded-full px-3 py-2 text-xs font-bold whitespace-nowrap 2xl:inline-flex", live ? "bg-emerald-50 text-emerald-700" : "bg-stone-100 text-stone-500")}>
              <span className="relative flex h-2 w-2">{live && <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-brand opacity-60" />}<span className={cx("relative inline-flex h-2 w-2 rounded-full", live ? "bg-brand" : "bg-stone-400")} /></span>
              {live ? HX[locale].live : HX[locale].offline}
            </span>

            {allowed.includes("pos") && <Link href="/pos" className="btn btn-primary hidden !rounded-full !px-4 !py-2.5 sm:inline-flex"><Plus size={16} strokeWidth={2.5} />{HX[locale].newOrder}</Link>}

            {/* notifications */}
            <div ref={bellRef} className="relative">
              <button onClick={() => { setBellOpen(!bellOpen); setUserOpen(false); }} aria-label={HX[locale].notif} aria-expanded={bellOpen}
                className={cx("relative grid h-11 w-11 place-items-center rounded-full border bg-white transition-all hover:border-brand hover:text-brand-600", bellOpen ? "border-brand text-brand-600 ring-4 ring-brand/15" : "border-line")}>
                <Bell size={18} />
                {alerts > 0 && <span className="absolute -end-0.5 -top-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-brand px-1 text-[10px] font-bold text-white ring-2 ring-white">{alerts}</span>}
              </button>
              <AnimatePresence>
                {bellOpen && (
                  <motion.div initial={{ opacity: 0, y: -6, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -6, scale: 0.97 }} transition={{ duration: 0.15 }}
                    className="absolute end-0 top-[calc(100%+0.6rem)] z-50 w-80 overflow-hidden rounded-3xl border border-line bg-white shadow-[0_28px_60px_-20px_rgba(7,42,32,.45)]">
                    <div className="flex items-center justify-between border-b border-line px-5 py-4"><p className="font-extrabold">{HX[locale].notif}</p>{alerts > 0 && <span className="rounded-full bg-brand-50 px-2.5 py-0.5 text-xs font-bold text-brand-600">{alerts}</span>}</div>
                    <div className="p-2">
                      {alerts === 0 && <div className="flex flex-col items-center gap-2 px-4 py-8 text-center text-sm text-muted"><span className="grid h-12 w-12 place-items-center rounded-2xl bg-brand-50 text-brand-600"><CheckCircle2 size={22} /></span>{HX[locale].caught}</div>}
                      {pendingCount > 0 && canOrders && (
                        <Link href="/orders?status=PENDING" onClick={() => setBellOpen(false)} className="flex items-center gap-3 rounded-2xl p-3 transition-colors hover:bg-paper">
                          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-amber-50 text-amber-700"><Clock size={19} /></span>
                          <span className="min-w-0 flex-1"><span className="block text-sm font-bold">{HX[locale].pending(pendingCount)}</span><span className="block text-xs text-muted">{HX[locale].pendingSub}</span></span>
                        </Link>
                      )}
                      {lowStock > 0 && allowed.includes("inventory") && (
                        <Link href="/inventory" onClick={() => setBellOpen(false)} className="flex items-center gap-3 rounded-2xl p-3 transition-colors hover:bg-paper">
                          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-red-50 text-red-600"><Package size={19} /></span>
                          <span className="min-w-0 flex-1"><span className="block text-sm font-bold">{HX[locale].low(lowStock)}</span><span className="block text-xs text-muted">{HX[locale].lowSub}</span></span>
                        </Link>
                      )}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* user menu */}
            <div ref={userRef} className="relative">
              <button onClick={() => { setUserOpen(!userOpen); setBellOpen(false); }} aria-expanded={userOpen}
                className={cx("flex items-center gap-2.5 rounded-full border bg-white py-1 ps-1 pe-3 transition-all hover:border-brand", userOpen ? "border-brand ring-4 ring-brand/15" : "border-line")}>
                <span className="grid h-9 w-9 place-items-center rounded-full bg-linear-to-br from-brand to-brand-600 text-sm font-bold text-white">{user.name.charAt(0)}</span>
                <span className="hidden text-start sm:block"><span className="block text-sm leading-tight font-bold">{user.name.split(" ")[0]}</span><span className="block text-[10px] leading-tight font-semibold tracking-wide text-muted uppercase">{user.role}</span></span>
                <ChevronDown size={15} className={cx("hidden text-muted transition-transform sm:block", userOpen && "rotate-180")} />
              </button>
              <AnimatePresence>
                {userOpen && (
                  <motion.div initial={{ opacity: 0, y: -6, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -6, scale: 0.97 }} transition={{ duration: 0.15 }}
                    className="absolute end-0 top-[calc(100%+0.6rem)] z-50 w-64 overflow-hidden rounded-3xl border border-line bg-white p-2 shadow-[0_28px_60px_-20px_rgba(7,42,32,.45)]">
                    <div className="flex items-center gap-3 rounded-2xl bg-paper p-3">
                      <span className="grid h-11 w-11 place-items-center rounded-full bg-linear-to-br from-brand to-brand-600 text-base font-bold text-white">{user.name.charAt(0)}</span>
                      <div className="min-w-0"><p className="truncate text-sm font-extrabold">{user.name}</p><p className="truncate text-[11px] font-semibold tracking-wide text-muted uppercase">{user.role} · {restaurant}</p></div>
                    </div>
                    {allowed.includes("settings") && <Link href="/settings" onClick={() => setUserOpen(false)} className="mt-1 flex items-center gap-3 rounded-2xl px-3 py-2.5 text-sm font-semibold transition-colors hover:bg-paper"><Settings size={17} className="text-muted" />{HX[locale].settings}</Link>}
                    <form action={logout}><button className="flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-sm font-semibold text-bad transition-colors hover:bg-red-50"><LogOut size={17} />{t("common.logout")}</button></form>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </header>
        <main className="p-4 md:p-8">{children}</main>
      </div>
    </div>
  );
}
