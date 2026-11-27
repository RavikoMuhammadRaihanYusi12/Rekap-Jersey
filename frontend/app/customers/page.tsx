"use client";

import { useQuery } from "@tanstack/react-query";
import { listCustomers } from "@/lib/api/client";
import { rp } from "@/lib/format";

export default function CustomersPage() {
  const { data } = useQuery({ queryKey: ["customers"], queryFn: listCustomers });

  return (
    <>
      <header className="border-b-2 border-foreground px-6 py-4">
        <h1 className="text-3xl font-bold">Pelanggan</h1>
      </header>

      <section className="p-6">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-base">
            <caption className="sr-only">Daftar pelanggan</caption>
            <thead className="border-b-2 border-foreground">
              <tr>
                <th scope="col" className="px-3 py-2 font-bold">Nama</th>
                <th scope="col" className="px-3 py-2 text-right font-bold">Pesanan</th>
                <th scope="col" className="px-3 py-2 text-right font-bold">Piutang</th>
              </tr>
            </thead>
            <tbody>
              {data?.map((c) => (
                <tr key={c.name} className="border-b border-separator">
                  <td className="px-3 py-3">{c.name}</td>
                  <td className="px-3 py-3 text-right">{c.orderCount}</td>
                  <td className="px-3 py-3 text-right">{rp(c.receivable)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {data && data.length === 0 && <p className="p-6 text-base">Belum ada pelanggan.</p>}
        </div>
      </section>
    </>
  );
}
