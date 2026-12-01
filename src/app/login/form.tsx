"use client";
import { useActionState, useEffect, useState } from "react";
import { motion } from "framer-motion";
import { ArrowRight, Eye, EyeOff, Loader2, Lock, Mail } from "lucide-react";
import { login } from "@/actions/auth";
import { useT } from "@/components/i18n-client";
import { LanguageSwitcher } from "@/components/language-switcher";

const DEMO = [
  ["Owner", "owner@restoflow.dev"], ["Manager", "manager@restoflow.dev"], ["Cashier", "cashier@restoflow.dev"], ["Kitchen", "kitchen@restoflow.dev"], ["Waiter", "waiter@restoflow.dev"],
];

export function LoginForm() {
  const { t } = useT();
  const [state, action, pending] = useActionState(login, {});
  const [email, setEmail] = useState("");
  const [show, setShow] = useState(false);
  // the hero is hidden on phones, so only load the video on desktop-width screens
  const [wide, setWide] = useState(false);
  useEffect(() => { const m = window.matchMedia("(min-width: 768px)"); setWide(m.matches); const f = () => setWide(m.matches); m.addEventListener("change", f); return () => m.removeEventListener("change", f); }, []);

  return (
    <div className="relative flex min-h-dvh w-full overflow-hidden bg-white">
      {/* split backdrop: deep green on the left, soft grey on the right, diagonal seam */}
      <div className="absolute inset-0 bg-forest [clip-path:polygon(0_0,52%_0,44%_100%,0_100%)]" />
      <div className="absolute inset-0 opacity-60 [clip-path:polygon(0_0,52%_0,44%_100%,0_100%)] [background:radial-gradient(700px_500px_at_10%_15%,#1d7a58_0%,transparent_60%),radial-gradient(600px_500px_at_40%_100%,#0f4a38_0%,transparent_60%)]" />

      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.45, ease: "easeOut" }}
        className="relative grid min-h-dvh w-full bg-white md:grid-cols-[1.1fr_1fr]">
        {/* left visual panel */}
        <div className="relative hidden min-h-dvh overflow-hidden bg-forest text-white [clip-path:polygon(0_0,100%_0,93%_100%,0_100%)] md:block">
          <div className="absolute inset-0 bg-cover bg-center" style={{ backgroundImage: "url(/login-restaurant.jpg)" }} />
          {wide && <video className="absolute inset-0 h-full w-full object-cover motion-reduce:hidden" src="/login-restaurant.mp4" poster="/login-restaurant.jpg" autoPlay muted loop playsInline preload="auto" aria-hidden />}
          <div className="absolute inset-0 [background:linear-gradient(180deg,rgba(6,35,26,0.35)_0%,rgba(6,35,26,0.15)_35%,rgba(6,35,26,0.88)_100%)]" />
          <div className="absolute inset-0 bg-emerald-900/20 mix-blend-multiply" />
          <div className="absolute -end-10 top-24 h-72 w-72 rounded-full border border-white/10" />
          <div className="absolute -end-24 top-10 h-[26rem] w-[26rem] rounded-full border border-white/5" />
          <div className="relative flex h-full flex-col justify-between p-8">
            <img src="/logo.png" alt="RestoFlow — Manage · Serve · Grow" className="h-20 w-auto max-w-none self-start object-contain drop-shadow-lg" />
            <div>
              <h2 className="max-w-sm text-4xl leading-tight font-extrabold">Run your whole restaurant from one place.</h2>
              <p className="mt-3 max-w-sm text-base text-emerald-100/70">POS, kitchen display, tables, inventory and analytics — connected in real time.</p>
              <div className="mt-6 flex items-center gap-3 rounded-2xl bg-white/10 p-3 pe-6 ring-1 ring-white/10 backdrop-blur [width:fit-content]">
                <div className="grid h-11 w-11 place-items-center rounded-full bg-linear-to-br from-brand to-emerald-300 text-lg font-bold text-forest">D</div>
                <div><p className="text-sm font-semibold">Dar Zitoun</p><p className="text-xs text-emerald-100/60">Marrakech · FR · AR · EN</p></div>
              </div>
            </div>
          </div>
        </div>

        {/* right form */}
        <div className="relative flex min-h-dvh flex-col px-6 py-6 sm:px-12 lg:px-16">
          <div className="pointer-events-none absolute -end-24 -top-24 h-72 w-72 rounded-full bg-brand/10 blur-3xl" />
          <div className="relative flex items-center justify-end">
            <LanguageSwitcher mode="menu" tone="light" />
          </div>

          <div className="relative my-auto w-full max-w-md self-center py-10">
            <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, delay: 0.1 }}>
              <span className="inline-flex items-center gap-2 rounded-full bg-brand-50 px-3.5 py-1.5 text-xs font-bold tracking-wide text-brand-600 uppercase">
                <span className="relative flex h-2 w-2"><span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-brand opacity-60" /><span className="relative inline-flex h-2 w-2 rounded-full bg-brand" /></span>
                Restaurant OS
              </span>
              <h1 className="mt-5 text-5xl leading-[1.05] font-extrabold tracking-tight">{t("login.hello")}</h1>
              <p className="mt-3 text-base text-muted">{t("login.title")}</p>

              <form action={action} className="mt-9 space-y-5">
                <div>
                  <label htmlFor="email" className="mb-2 block text-xs font-bold tracking-wide text-ink/70 uppercase">{t("common.email")}</label>
                  <div className="group relative">
                    <span className="absolute start-2.5 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-xl bg-paper text-muted transition-colors group-focus-within:bg-brand-50 group-focus-within:text-brand-600"><Mail size={17} /></span>
                    <input id="email" className="h-14 w-full rounded-2xl border border-line bg-white ps-14 pe-4 text-[0.95rem] font-medium shadow-sm outline-none transition placeholder:font-normal placeholder:text-stone-400 focus:border-brand focus:ring-4 focus:ring-brand/15"
                      name="email" type="email" required autoComplete="username" placeholder="name@restaurant.com" value={email} onChange={(e) => setEmail(e.target.value)} />
                  </div>
                </div>
                <div>
                  <label htmlFor="password" className="mb-2 block text-xs font-bold tracking-wide text-ink/70 uppercase">{t("login.password")}</label>
                  <div className="group relative">
                    <span className="absolute start-2.5 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-xl bg-paper text-muted transition-colors group-focus-within:bg-brand-50 group-focus-within:text-brand-600"><Lock size={17} /></span>
                    <input id="password" className="h-14 w-full rounded-2xl border border-line bg-white ps-14 pe-14 text-[0.95rem] font-medium shadow-sm outline-none transition placeholder:font-normal placeholder:text-stone-400 focus:border-brand focus:ring-4 focus:ring-brand/15"
                      name="password" type={show ? "text" : "password"} required autoComplete="current-password" placeholder="••••••••" />
                    <button type="button" onClick={() => setShow(!show)} className="absolute end-2.5 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-xl text-muted transition-colors hover:bg-paper hover:text-ink" aria-label="Show password">{show ? <EyeOff size={17} /> : <Eye size={17} />}</button>
                  </div>
                </div>
                {state.error && <p role="alert" className="rounded-2xl bg-red-50 px-4 py-3 text-sm font-medium text-bad ring-1 ring-red-100">{state.error}</p>}
                <button disabled={pending} className="group btn btn-primary h-14 w-full !rounded-2xl text-base">
                  {pending ? <Loader2 size={18} className="animate-spin" /> : null}{t("login.submit")}
                  {!pending && <ArrowRight size={18} className="transition-transform group-hover:translate-x-1 rtl:rotate-180 rtl:group-hover:-translate-x-1" />}
                </button>
              </form>

              <div className="mt-9">
                <div className="mb-3 flex items-center gap-3 text-[11px] font-bold tracking-wide text-muted uppercase"><span className="h-px flex-1 bg-line" />{t("login.demo")} · demo1234<span className="h-px flex-1 bg-line" /></div>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {DEMO.map(([r, e]) => {
                    const on = email === e;
                    return (
                      <button key={e} type="button" onClick={() => setEmail(e)} aria-pressed={on}
                        className={`flex items-center gap-2.5 rounded-2xl border p-2.5 text-start transition-all hover:-translate-y-0.5 ${on ? "border-brand bg-brand-50 shadow-[0_8px_20px_-12px_rgba(18,160,109,.7)]" : "border-line bg-white hover:border-brand/50"}`}>
                        <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl text-sm font-extrabold ${on ? "bg-brand text-white" : "bg-paper text-forest"}`}>{r.charAt(0)}</span>
                        <span className="min-w-0"><span className="block text-sm leading-tight font-bold">{r}</span><span className="block truncate text-[11px] text-muted">{e.split("@")[0]}@</span></span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </motion.div>
          </div>

          <p className="relative text-center text-xs text-stone-400">RestoFlow · Manage · Serve · Grow</p>
        </div>
      </motion.div>
    </div>
  );
}
