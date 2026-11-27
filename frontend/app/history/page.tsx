"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import { Pager } from "@/components/pager";
import { listEvents } from "@/lib/api/client";
import { PAGE_SIZE, type EventType, type OrderEvent } from "@/lib/api/mock";
import { waktu } from "@/lib/format";
import { EVENT_LABEL, STATUS_LABEL } from "@/lib/format/labels";

const TYPES = Object.keys(EVENT_LABEL) as EventType[];

function describe(e: OrderEvent): string {
  if (e.type === "STATUS_CHANGED" && e.from && e.to) {
    return `${STATUS_LABEL[e.from]} → ${STATUS_LABEL[e.to]}`;
  }
  return e.detail;
}

export default function HistoryPage() {
  const [type, setType] = useState<EventType | "SEMUA">("SEMUA");
  const [page, setPage] = useState(1);

  const { data } = useQuery({
    queryKey: ["history", { type, page }],
    queryFn: () => listEvents({ type, page }),
    placeholderData: keepPreviousData,
  });

  const pages = Math.max(1, Math.ceil((data?.total ?? 0) / PAGE_SIZE));

  return (
    <>
      <header className="border-b-2 border-foreground px-6 py-4">
        <h1 className="text-3xl font-bold">Riwayat</h1>
      </header>

      <div role="group" aria-label="Filter kejadian" className="flex flex-wrap gap-2 px-6 pt-6">
        {(["SEMUA", ...TYPES] as const).map((t) => (
          <button
            key={t}
            type="button"
            aria-pressed={type === t}
            onClick={() => {
              setType(t);
              setPage(1);
            }}
            className={`border-2 px-3 py-1 text-base ${
              type === t
                ? "border-foreground bg-foreground font-bold text-background"
                : "border-foreground bg-background text-foreground"
            }`}
          >
            {t === "SEMUA" ? "Semua" : EVENT_LABEL[t]}
          </button>
        ))}
      </div>

      <section className="p-6">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-base">
            <caption className="sr-only">Riwayat kejadian</caption>
            <thead className="border-b-2 border-foreground">
              <tr>
                <th scope="col" className="px-3 py-2 font-bold">Waktu</th>
                <th scope="col" className="px-3 py-2 font-bold">Pesanan</th>
                <th scope="col" className="px-3 py-2 font-bold">Kejadian</th>
                <th scope="col" className="px-3 py-2 font-bold">Keterangan</th>
              </tr>
            </thead>
            <tbody>
              {data?.rows.map((e) => (
                <tr key={e.id} className="border-b border-separator">
                  <td className="whitespace-nowrap px-3 py-3">{waktu(e.at)}</td>
                  <td className="px-3 py-3">
                    <Link href={`/orders/view?id=${e.orderCode}`} className="font-bold text-accent underline">
                      {e.orderCode}
                    </Link>
                  </td>
                  <td className="px-3 py-3">{EVENT_LABEL[e.type]}</td>
                  <td className="px-3 py-3">{describe(e)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {data && data.rows.length === 0 && <p className="p-6 text-base">Belum ada kejadian.</p>}
        </div>
        <Pager page={page} pages={pages} onChange={setPage} />
      </section>
    </>
  );
}
