export type Period = "bulan_ini" | "bulan_lalu" | "3_bulan" | "tahun_ini";

const pad = (n: number) => String(n).padStart(2, "0");
const iso = (d: Date) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export const todayIso = () => iso(new Date());

// ponytail: memakai zona waktu sistem (pengguna di Indonesia = WIB).
// Upgrade: konversi Asia/Jakarta eksplisit jika aplikasi dipakai di luar WIB.
export function periodRange(period: Period, now: Date): { from: string; to: string } {
  const y = now.getFullYear();
  const m = now.getMonth();
  const today = iso(now);
  switch (period) {
    case "bulan_ini":
      return { from: iso(new Date(y, m, 1)), to: today };
    case "bulan_lalu":
      return { from: iso(new Date(y, m - 1, 1)), to: iso(new Date(y, m, 0)) };
    case "3_bulan":
      return { from: iso(new Date(y, m - 2, 1)), to: today };
    case "tahun_ini":
      return { from: iso(new Date(y, 0, 1)), to: today };
  }
}
