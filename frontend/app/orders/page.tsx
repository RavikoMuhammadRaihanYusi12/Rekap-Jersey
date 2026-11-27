"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useEffect, useState } from "react";
import { OrderForm, blankOrder } from "@/components/order-form";
import { Pager } from "@/components/pager";
import { listOrders } from "@/lib/api/client";
import { PAGE_SIZE, type Status } from "@/lib/api/mock";
import { rp, tanggal } from "@/lib/format";
import { PAY_LABEL, STATUS_LABEL } from "@/lib/format/labels";

type StatusFilter = Status | "SEMUA";

const FILTERS: { value: StatusFilter; label: string }[] = [
  { value: "SEMUA", label: "Semua" },
  ...(Object.keys(STATUS_LABEL) as Status[]).map((s) => ({
    value: s,
    label: STATUS_LABEL[s],
  })),
];

export default function OrdersPage() {
  const [input, setInput] = useState("");
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<StatusFilter>("SEMUA");
  const [page, setPage] = useState(1);
  const [formOpen, setFormOpen] = useState(false);

  // Debounce 200 ms (FR-04).
  useEffect(() => {
    const t = setTimeout(() => {
      setQuery(input);
      setPage(1);
    }, 200);
    return () => clearTimeout(t);
  }, [input]);

  const filter = { query, status, page };
  const { data } = useQuery({
    queryKey: ["orders", filter],
    queryFn: () => listOrders(filter),
    placeholderData: keepPreviousData,
  });

  const pages = Math.max(1, Math.ceil((data?.total ?? 0) / PAGE_SIZE));

  return (
    <>
      <header className="flex flex-wrap items-center justify-between gap-4 border-b-2 border-foreground px-6 py-4">
        <h1 className="text-3xl font-bold">Pesanan</h1>
        <div className="flex items-center gap-3">
          <label className="flex flex-col text-base">
            <span className="sr-only">Cari pesanan</span>
            <input
              type="search"
              placeholder="Cari kode atau pelanggan"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              className="w-64 border-2 border-foreground bg-background px-3 py-2 text-base"
            />
          </label>
          <button type="button" onClick={() => setFormOpen(true)} className="btn-primary">
            Pesanan baru
          </button>
        </div>
      </header>

      <div role="group" aria-label="Filter status" className="flex flex-wrap gap-2 px-6 pt-6">
        {FILTERS.map((f) => (
          <button
            key={f.value}
            type="button"
            aria-pressed={status === f.value}
            onClick={() => {
              setStatus(f.value);
              setPage(1);
            }}
            className={`border-2 px-3 py-1 text-base ${
              status === f.value
                ? "border-foreground bg-foreground font-bold text-background"
                : "border-foreground bg-background text-foreground"
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      <section className="p-6">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-base">
            <caption className="sr-only">Daftar pesanan</caption>
            <thead className="border-b-2 border-foreground">
              <tr>
                <th scope="col" className="px-3 py-2 font-bold">Kode</th>
                <th scope="col" className="px-3 py-2 font-bold">Pelanggan</th>
                <th scope="col" className="px-3 py-2 font-bold">Pesan</th>
                <th scope="col" className="px-3 py-2 font-bold">Tenggat</th>
                <th scope="col" className="px-3 py-2 text-right font-bold">Total</th>
                <th scope="col" className="px-3 py-2 font-bold">Status</th>
                <th scope="col" className="px-3 py-2 font-bold">Bayar</th>
              </tr>
            </thead>
            <tbody>
              {data?.rows.map((r) => (
                <tr key={r.code} className="border-b border-separator">
                  <td className="px-3 py-3">
                    <Link href={`/orders/view?id=${r.code}`} className="font-bold text-accent underline">
                      {r.code}
                    </Link>
                  </td>
                  <td className="px-3 py-3">{r.customer}</td>
                  <td className="px-3 py-3">{tanggal(r.orderDate)}</td>
                  <td className="px-3 py-3">{r.dueDate ? tanggal(r.dueDate) : "—"}</td>
                  <td className="px-3 py-3 text-right">{rp(r.total)}</td>
                  <td className="px-3 py-3">{STATUS_LABEL[r.status]}</td>
                  <td className="px-3 py-3">{PAY_LABEL[r.payStatus]}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {data && data.rows.length === 0 && (
            <p className="p-6 text-base">Tidak ada pesanan yang cocok dengan pencarian ini.</p>
          )}
        </div>

        <Pager page={page} pages={pages} onChange={setPage} />
      </section>

      {formOpen && <OrderForm code={null} initial={blankOrder()} onClose={() => setFormOpen(false)} />}
    </>
  );
}
