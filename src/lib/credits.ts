import fs from "node:fs";
import path from "node:path";

export type Credit = { file: string; title: string; author: string; license: string; licenseUrl: string | null; source: string };

const FILE = path.join(process.cwd(), "public", "dishes", "CREDITS.md");
let cache: { mtime: number; map: Map<string, Credit> } | null = null;

/** Canonical Creative Commons deed URL for a short license name such as "CC BY-SA 4.0". */
export function licenseUrl(name: string): string | null {
  const n = name.trim();
  if (/^CC0/i.test(n)) return "https://creativecommons.org/publicdomain/zero/1.0/";
  const m = n.match(/^CC[ -](BY(?:-SA)?(?:-NC)?(?:-ND)?)[ -]?(\d\.\d)$/i);
  return m ? `https://creativecommons.org/licenses/${m[1].toLowerCase()}/${m[2]}/` : null;
}

/** Parses public/dishes/CREDITS.md (the single source of truth for photo attributions). Keyed by public URL, e.g. "/dishes/harira.jpg". */
export function getCredits(): Map<string, Credit> {
  let mtime = 0;
  try { mtime = fs.statSync(FILE).mtimeMs; } catch { return new Map(); }
  if (cache && cache.mtime === mtime) return cache.map;
  const map = new Map<string, Credit>();
  for (const line of fs.readFileSync(FILE, "utf8").split(/\r?\n/)) {
    const m = line.match(/^- \*\*(.+?)\*\* — (.+)$/);
    if (!m) continue;
    const parts = m[2].split(" · ").map((x) => x.trim());
    if (parts.length < 4) continue;
    const source = parts[parts.length - 1], license = parts[parts.length - 2];
    map.set(`/dishes/${m[1]}`, { file: m[1], title: parts[0], author: parts.slice(1, -2).join(" · "), license, licenseUrl: licenseUrl(license), source });
  }
  cache = { mtime, map };
  return map;
}
