"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { listTrash, restoreOrder } from "@/lib/api/client";
import { invalidateOrders } from "@/lib/api/queries";
import { rp, waktu } from "@/lib/format";

export default function TrashPage() {
  const qc = useQueryClient();
  const { data } = useQuery({ queryKey: ["trash"], queryFn: listTrash });

  const restore = useMutation({
    mutationFn: (code: string) => restoreOrder(code),
    onSuccess: () => invalidateOrders(qc),
  });

  return (
    <>
      <header className="border-b-2 border-foreground px-6 py-4">
        <h1 className="text-3xl font-bold">Sampah</h1>
        <p className="mt-2 text-base">Pesanan yang dihapus bisa dipulihkan di sini.</p>
      </header>

      <section className="p-6">
        {restore.error && (
          <p role="alert" className="mb-4 border-l-4 border-danger px-3 py-2 text-base font-bold text-danger">
            {restore.error.message}
          </p>
        )}
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-base">
            <caption className="sr-only">Pesanan di Sampah</caption>
            <thead className="border-b-2 border-foreground">
              <tr>
                <th scope="col" className="px-3 py-2 font-bold">Kode</th>
                <th scope="col" className="px-3 py-2 font-bold">Pelanggan</th>
                <th scope="col" className="px-3 py-2 text-right font-bold">Total</th>
                <th scope="col" className="px-3 py-2 font-bold">Dihapus</th>
                <th scope="col" className="px-3 py-2"><span className="sr-only">Aksi</span></th>
              </tr>
            </thead>
            <tbody>
              {data?.map((t) => (
                <tr key={t.code} className="border-b border-separator">
                  <td className="px-3 py-3">{t.code}</td>
                  <td className="px-3 py-3">{t.customer}</td>
                  <td className="px-3 py-3 text-right">{rp(t.total)}</td>
                  <td className="px-3 py-3">{waktu(t.deletedAt)}</td>
                  <td className="px-3 py-3 text-right">
                    <button
                      type="button"
                      disabled={restore.isPending}
                      onClick={() => restore.mutate(t.code)}
                      className="btn-secondary"
                    >
                      Pulihkan
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {data && data.length === 0 && <p className="p-6 text-base">Sampah kosong.</p>}
        </div>
      </section>
    </>
  );
}
