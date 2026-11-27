// Pilihan dan tambahan harga item. Aturan harga sama dengan internal/service/pricing.go; Go yang menghitung hasil akhir.
export type Sleeve = "PANJANG" | "PENDEK" | "TANPA";
export type Collar = "BIASA" | "POLO" | "KARET";

export const SLEEVE_LABEL: Record<Sleeve, string> = {
  PANJANG: "Lengan panjang",
  PENDEK: "Lengan pendek",
  TANPA: "Tanpa lengan",
};

export const COLLAR_LABEL: Record<Collar, string> = {
  BIASA: "Kerah biasa",
  POLO: "Kerah polo",
  KARET: "Kerah karet",
};

// Tambahan harga per item: lengan panjang +5.000; kerah polo +5.000; kerah karet +10.000.
export function surcharge(sleeve: Sleeve, collar: Collar): number {
  let s = 0;
  if (sleeve === "PANJANG") s += 5000;
  if (collar === "POLO") s += 5000;
  if (collar === "KARET") s += 10000;
  return s;
}

export function unitPriceOf(i: { unitPrice: number; sleeve: Sleeve; collar: Collar }): number {
  return i.unitPrice + surcharge(i.sleeve, i.collar);
}

// Bonus tidak ditagih, jadi hanya qty yang dikali.
export function lineTotalOf(i: { qty: number; unitPrice: number; sleeve: Sleeve; collar: Collar }): number {
  return i.qty * unitPriceOf(i);
}
