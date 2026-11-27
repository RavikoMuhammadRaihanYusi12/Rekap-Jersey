"use client";

import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { dashboardSummary } from "@/lib/api/client";
import type { Period } from "@/lib/api/period";
import { rp } from "@/lib/format";

const PERIODS: { value: Period; label: string }[] = [
  { value: "bulan_ini", label: "Bulan ini" },
  { value: "bulan_lalu", label: "Bulan lalu" },
  { value: "3_bulan", label: "3 bulan" },
  { value: "tahun_ini", label: "Tahun ini" },
];

export default function DashboardPage() {
  const [period, setPeriod] = useState<Period>("bulan_ini");
  const { data } = useQuery({
    queryKey: ["dashboard", period],
    queryFn: () => dashboardSummary(period),
  });

  const cards = [
    {
      label: "Pesanan",
      value: data ? String(data.orderCount) : "—",
      hint: "Pesanan non-batal pada periode",
    },
    {
      label: "Omzet",
      value: data ? rp(data.revenue) : "—",
      hint: "Total pesanan non-batal pada periode",
    },
    {
      label: "Uang masuk",
      value: data ? rp(data.cashIn) : "—",
      hint: "Pembayaran masuk pada periode",
    },
    {
      label: "Piutang",
      value: data ? rp(data.receivable) : "—",
      hint: "Sisa tagihan semua pesanan aktif",
    },
  ];

  return (
    <>
      <header className="flex flex-wrap items-center justify-between gap-4 border-b-2 border-foreground px-6 py-4">
        <h1 className="text-3xl font-bold">Dashboard</h1>
        <div role="group" aria-label="Periode" className="inline-flex gap-2">
          {PERIODS.map((p) => (
            <button
              key={p.value}
              type="button"
              aria-pressed={period === p.value}
              onClick={() => setPeriod(p.value)}
              className={`border-2 px-3 py-1 text-base ${
                period === p.value
                  ? "border-foreground bg-foreground font-bold text-background"
                  : "border-foreground bg-background text-foreground"
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
      </header>

      <section className="grid grid-cols-2 gap-6 p-6 xl:grid-cols-4">
        {cards.map((c) => (
          <div key={c.label} className="border-l-4 border-primary bg-surface p-6">
            <p className="text-base font-bold uppercase tracking-wider text-muted">{c.label}</p>
            <p className="mt-2 text-3xl font-bold">{c.value}</p>
            <p className="mt-2 text-sm text-muted">{c.hint}</p>
          </div>
        ))}
      </section>
    </>
  );
}
