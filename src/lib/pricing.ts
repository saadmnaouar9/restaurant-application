export type Discount = { kind: "PERCENT" | "FIXED"; value: number } | null | undefined;
export const r2 = (n: number) => Math.round(n * 100) / 100;

export function computeTotals(subtotal: number, discount: Discount, rate: number, inclusive: boolean) {
  let d = 0;
  if (discount) d = discount.kind === "PERCENT" ? (subtotal * Math.min(discount.value, 100)) / 100 : Math.min(discount.value, subtotal);
  d = r2(d);
  const base = subtotal - d;
  if (inclusive) return { discount: d, tax: r2(base - base / (1 + rate / 100)), total: r2(base) };
  const tax = r2((base * rate) / 100);
  return { discount: d, tax, total: r2(base + tax) };
}
