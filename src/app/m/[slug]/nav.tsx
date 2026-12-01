"use client";
import { useEffect, useRef, useState } from "react";

/** Sticky category pills that highlight the section currently in view. */
export function CategoryNav({ cats }: { cats: { id: string; name: string; count: number }[] }) {
  const [active, setActive] = useState(cats[0]?.id);
  const bar = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const els = cats.map((c) => document.getElementById(c.id)).filter(Boolean) as HTMLElement[];
    const io = new IntersectionObserver(
      (entries) => { const v = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0]; if (v) setActive(v.target.id); },
      { rootMargin: "-30% 0px -60% 0px" },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [cats]);

  useEffect(() => { bar.current?.querySelector<HTMLElement>(`[data-id="${active}"]`)?.scrollIntoView({ inline: "center", block: "nearest", behavior: "smooth" }); }, [active]);

  return (
    <nav className="sticky top-0 z-20 border-b border-line bg-white/90 backdrop-blur-md">
      <div ref={bar} className="scroll-thin mx-auto flex max-w-6xl gap-2 overflow-x-auto px-4 py-3 sm:px-6">
        {cats.map((c) => (
          <a key={c.id} data-id={c.id} href={`#${c.id}`}
            className={`shrink-0 rounded-full px-4 py-2 text-sm font-semibold transition-colors ${active === c.id ? "bg-forest text-white shadow" : "bg-stone-100 text-muted hover:bg-brand-50 hover:text-brand-600"}`}>
            {c.name}<span className={`ms-1.5 text-xs ${active === c.id ? "text-white/60" : "text-stone-400"}`}>{c.count}</span>
          </a>
        ))}
      </div>
    </nav>
  );
}
