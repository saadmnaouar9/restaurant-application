import { notFound } from "next/navigation";
import { MapPin, Phone } from "lucide-react";
import { db } from "@/lib/db";
import { getLocale } from "@/lib/i18n-server";
import { money, num } from "@/lib/format";
import { getCredits } from "@/lib/credits";
import { FoodImage } from "@/components/ui";
import { MenuLang } from "./lang";
import { CategoryNav } from "./nav";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const r = await db.restaurant.findUnique({ where: { slug: (await params).slug }, select: { name: true } });
  return { title: r ? `${r.name} — Menu` : "Menu" };
}

const T = {
  fr: { credits: "Crédits photos", intro: "Photographies issues de Wikimedia Commons, sous licences libres.", photo: "Photo", by: "par", source: "Source", table: "Table" },
  en: { credits: "Photo credits", intro: "Photographs from Wikimedia Commons, used under free licenses.", photo: "Photo", by: "by", source: "Source", table: "Table" },
  ar: { credits: "حقوق الصور", intro: "الصور من ويكيميديا كومنز وبتراخيص حرة.", photo: "صورة", by: "بواسطة", source: "المصدر", table: "طاولة" },
} as const;

// Seed descriptions start with an emoji; photos make it redundant.
const clean = (d?: string | null) => (d ?? "").replace(/^[\p{Extended_Pictographic}️‍\s]+/u, "").trim();

export default async function PublicMenu({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ table?: string }> }) {
  const { slug } = await params;
  const { table } = await searchParams;
  const r = await db.restaurant.findUnique({
    where: { slug },
    include: { categories: { orderBy: { sort: "asc" }, include: { products: { where: { available: true }, orderBy: { name: "asc" }, include: { variations: true, modifierGroups: { include: { group: { include: { options: true } } } } } } } } },
  });
  if (!r) notFound();
  const locale = await getLocale();
  const tx = T[locale];
  const pick = (fr: string, ar?: string | null, en?: string | null) => (locale === "ar" && ar ? ar : locale === "en" && en ? en : fr);
  const m = (v: unknown) => money(num(v), r.currency, locale);
  const cats = r.categories.filter((c) => c.products.length);
  const today = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"][new Date().getDay()];
  const hours = (r.openingHours as Record<string, { open: string; close: string; closed: boolean }>)?.[today];

  // Attributions for the photos actually shown on this page (read from public/dishes/CREDITS.md).
  const credits = getCredits();
  const credited = cats.flatMap((c) => c.products).flatMap((p) => { const cr = p.imageUrl ? credits.get(p.imageUrl) : undefined; return cr ? [{ dish: pick(p.name, p.nameAr, p.nameEn), cr }] : []; });

  return (
    <div className="min-h-screen bg-paper pb-16">
      <header className="relative overflow-hidden bg-forest text-white">
        <div className="absolute inset-0 [background:radial-gradient(700px_320px_at_90%_-10%,#1f8c64_0%,transparent_60%),radial-gradient(600px_300px_at_0%_110%,#0e5a41_0%,transparent_60%)]" />
        <div className="relative mx-auto max-w-6xl px-4 pb-10 pt-6 sm:px-6 sm:pb-14">
          <div className="mb-8 flex items-center justify-between">
            {r.logoUrl ? <img src={r.logoUrl} alt="" className="h-12 w-12 rounded-2xl object-cover ring-2 ring-white/20" /> : <span />}
            <MenuLang locale={locale} />
          </div>
          <h1 className="text-4xl font-extrabold tracking-tight sm:text-6xl">{r.name}</h1>
          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-emerald-100/80">
            {r.city && <span className="inline-flex items-center gap-1.5"><MapPin size={14} />{r.city}</span>}
            {hours && !hours.closed && <span>{hours.open} – {hours.close}</span>}
            {table && <span className="rounded-full bg-brand px-3 py-1 text-xs font-bold text-white">{tx.table} {table.replace(/\D/g, "").slice(0, 3)}</span>}
          </div>
        </div>
      </header>

      <CategoryNav cats={cats.map((c) => ({ id: c.id, name: pick(c.name, c.nameAr, c.nameEn), count: c.products.length }))} />

      <main className="mx-auto max-w-6xl space-y-12 px-4 py-8 sm:px-6 sm:py-10">
        {cats.map((c, ci) => (
          <section key={c.id} id={c.id} className="scroll-mt-20">
            <div className="mb-4 flex items-baseline gap-3">
              <h2 className="text-2xl font-extrabold tracking-tight sm:text-3xl">{pick(c.name, c.nameAr, c.nameEn)}</h2>
              <span className="h-px flex-1 bg-line" />
            </div>
            <div className="grid gap-3 sm:gap-5 md:grid-cols-2 lg:grid-cols-3">
              {c.products.map((p, pi) => {
                const desc = clean(p.description);
                const extras = p.modifierGroups.flatMap((g) => g.group.options.map((o) => o.name));
                return (
                  <article key={p.id} className="group flex gap-3.5 overflow-hidden rounded-3xl border border-line bg-white p-2.5 shadow-[0_1px_2px_rgba(7,42,32,.04),0_14px_30px_-20px_rgba(7,42,32,.25)] transition-all hover:-translate-y-0.5 hover:shadow-[0_22px_40px_-20px_rgba(7,42,32,.3)] md:flex-col md:gap-0 md:p-3">
                    <div className="relative shrink-0 overflow-hidden rounded-2xl md:rounded-[1.25rem]">
                      <FoodImage src={p.imageUrl} name={p.name} priority={ci === 0 && pi < 3} className="h-28 w-28 transition-transform duration-500 group-hover:scale-105 md:aspect-[4/3] md:h-auto md:w-full" />
                      <span className="absolute start-2 top-2 hidden rounded-full bg-white/95 px-3 py-1 text-sm font-extrabold text-brand-600 shadow-sm md:block">{m(p.price)}</span>
                    </div>
                    <div className="flex min-w-0 flex-1 flex-col py-1 md:px-1.5 md:pt-3.5 md:pb-1.5">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="text-[1.02rem] leading-snug font-bold">{pick(p.name, p.nameAr, p.nameEn)}</h3>
                        <b className="shrink-0 text-[0.95rem] text-brand-600 md:hidden">{m(p.price)}</b>
                      </div>
                      {desc && <p className="mt-1 line-clamp-2 text-[0.8rem] leading-relaxed text-muted">{desc}</p>}
                      <div className="mt-auto flex flex-wrap gap-1.5 pt-2.5">
                        {p.variations.map((v) => <span key={v.id} className="rounded-full bg-stone-100 px-2.5 py-0.5 text-[11px] font-semibold text-stone-600">{v.name}{num(v.priceDelta) ? ` +${m(v.priceDelta)}` : ""}</span>)}
                        {extras.length > 0 && <span className="rounded-full bg-brand-50 px-2.5 py-0.5 text-[11px] font-semibold text-brand-600">+ {extras.slice(0, 3).join(" · ")}{extras.length > 3 ? " …" : ""}</span>}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        ))}
      </main>

      <footer className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-1 border-t border-line pt-6 text-sm text-muted">
          {r.address && <span className="inline-flex items-center gap-1.5"><MapPin size={14} />{r.address}</span>}
          {r.phone && <span className="inline-flex items-center gap-1.5"><Phone size={14} />{r.phone}</span>}
        </div>
        {credited.length > 0 && (
          <details className="group mx-auto mt-6 max-w-3xl text-center text-[11px] leading-relaxed text-stone-400">
            <summary className="mx-auto w-fit cursor-pointer list-none rounded-full px-3 py-1 font-semibold tracking-wide uppercase transition-colors hover:text-brand-600 [&::-webkit-details-marker]:hidden">{tx.credits} ▾</summary>
            <p className="mt-2">{tx.intro}</p>
            <ul className="mt-3 space-y-1 text-start sm:columns-2 sm:gap-8">
              {credited.map(({ dish, cr }) => (
                <li key={cr.file} className="break-inside-avoid">
                  <span className="font-semibold text-stone-500">{dish}</span> — {tx.photo} “{cr.title.replace(/\.[a-z]+$/i, "")}” {cr.author && <>{tx.by} {cr.author}, </>}
                  {cr.licenseUrl ? <a href={cr.licenseUrl} target="_blank" rel="noopener noreferrer license" className="underline decoration-stone-300 underline-offset-2 hover:text-brand-600">{cr.license}</a> : <span>{cr.license}</span>}
                  {" · "}<a href={cr.source} target="_blank" rel="noopener noreferrer" className="underline decoration-stone-300 underline-offset-2 hover:text-brand-600">{tx.source}</a>
                </li>
              ))}
            </ul>
          </details>
        )}
      </footer>
    </div>
  );
}
