"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { OrderForm, toInput } from "@/components/order-form";
import { PaymentForm } from "@/components/payment-form";
import {
  ApiError,
  NEXT_STATUS,
  type PaymentInput,
  type PaymentRow,
  type Status,
} from "@/lib/api/mock";
import { addPayment, changeStatus, deleteOrder, getOrder, voidPayment } from "@/lib/api/client";
import { invalidateOrders } from "@/lib/api/queries";
import { rp, tanggal } from "@/lib/format";
import { COLLAR_LABEL, SLEEVE_LABEL, lineTotalOf, unitPriceOf } from "@/lib/api/pricing";
import { METHOD_LABEL, PAY_LABEL, STATUS_DOT, STATUS_LABEL } from "@/lib/format/labels";

export default function OrderViewPage() {
  return (
    <Suspense fallback={null}>
      <OrderView />
    </Suspense>
  );
}

function OrderView() {
  const id = useSearchParams().get("id") ?? "";
  const qc = useQueryClient();
  const router = useRouter();
  const [formOpen, setFormOpen] = useState(false);

  const { data, error } = useQuery({
    queryKey: ["order", id],
    queryFn: () => getOrder(id),
    enabled: id !== "",
  });

  const move = useMutation({
    mutationFn: (to: Status) => changeStatus(id, to),
    onSuccess: () => invalidateOrders(qc),
  });

  const remove = useMutation({
    mutationFn: () => deleteOrder(id),
    onSuccess: () => {
      invalidateOrders(qc);
      router.push("/orders");
    },
  });

  // Lebih bayar: tanya dulu, lalu kirim ulang dengan confirmOver.
  const pay = useMutation({
    mutationFn: async (input: PaymentInput) => {
      try {
        return await addPayment(id, input);
      } catch (e) {
        if (e instanceof ApiError && e.code === "OVERPAYMENT" && window.confirm(e.message)) {
          return addPayment(id, input, true);
        }
        throw e;
      }
    },
    onSuccess: () => invalidateOrders(qc),
  });

  const voidPay = useMutation({
    mutationFn: async ({ pid, reason }: { pid: number; reason: string }) => {
      await voidPayment(pid, reason);
    },
    onSuccess: () => invalidateOrders(qc),
  });

  if (!id) return <Notice text="Kode pesanan tidak diberikan." />;
  if (error) {
    return <Notice text={error instanceof ApiError ? error.message : "Gagal memuat pesanan."} />;
  }
  if (!data) return <Notice text="Memuat pesanan…" />;

  const final = data.status === "SELESAI" || data.status === "BATAL";
  const primary = NEXT_STATUS[data.status].find((s) => s !== "BATAL");
  const sisa = Math.max(0, data.total - data.paid);

  const askMove = (to: Status) => {
    if (
      to === "BATAL" &&
      !window.confirm(`Batalkan pesanan ${data.code}? Pesanan batal tidak dihitung di omzet dan piutang.`)
    ) {
      return;
    }
    move.mutate(to);
  };

  const askRemove = () => {
    if (window.confirm(`Pindahkan pesanan ${data.code} ke Sampah? Pesanan bisa dipulihkan dari menu Sampah.`)) {
      remove.mutate();
    }
  };

  const askVoid = (p: PaymentRow) => {
    const reason = window.prompt(`Alasan membatalkan pembayaran ${rp(p.amount)}?`);
    if (reason?.trim()) voidPay.mutate({ pid: p.id, reason });
  };

  const payFields = pay.error instanceof ApiError ? pay.error.fields : {};

  return (
    <>
      <header className="flex flex-wrap items-start justify-between gap-4 border-b border-separator bg-surface px-6 py-4">
        <div>
          <Link href="/orders" className="text-sm text-accent">
            ← Pesanan
          </Link>
          <h1 className="mt-1 text-xl font-semibold">{data.code}</h1>
          <p className="text-sm text-muted">{data.customer}</p>
        </div>
        <div className="flex gap-2">
          {!final && (
            <button
              type="button"
              onClick={() => setFormOpen(true)}
              className="btn-secondary"
            >
              Ubah
            </button>
          )}
          <button
            type="button"
            disabled={remove.isPending}
            onClick={askRemove}
            className="border-2 border-danger px-3 py-2 font-bold text-danger disabled:opacity-50"
          >
            Hapus
          </button>
        </div>
      </header>

      <div className="grid gap-4 p-6 xl:grid-cols-3">
        <section className="space-y-6 border-t-4 border-primary bg-surface p-6 xl:col-span-2">
          <dl className="grid grid-cols-2 gap-4 text-sm md:grid-cols-3">
            <Info label="Tanggal pesan" value={tanggal(data.orderDate)} />
            <Info label="Tenggat" value={data.dueDate ? tanggal(data.dueDate) : "—"} />
            <Info label="Catatan" value={data.notes || "—"} />
            <Info label="Alamat kirim" value={data.shippingAddress || "—"} className="col-span-2 md:col-span-3" />
          </dl>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-separator text-muted">
                <tr>
                  <th className="py-2 pr-3 font-medium">Model</th>
                  <th className="py-2 pr-3 font-medium">Ukuran</th>
                  <th className="py-2 pr-3 font-medium">Opsi</th>
                  <th className="py-2 pr-3 font-medium">Bahan</th>
                  <th className="py-2 pr-3 font-medium">Sablon</th>
                  <th className="py-2 pr-3 text-right font-medium">Qty</th>
                  <th className="py-2 pr-3 text-right font-medium">Harga</th>
                  <th className="py-2 text-right font-medium">Subtotal</th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((it, i) => (
                  <tr key={i} className="border-b border-separator align-top last:border-0">
                    <td className="py-2 pr-3">
                      {it.model}
                      {it.notes && <span className="block text-xs text-muted">{it.notes}</span>}
                    </td>
                    <td className="py-2 pr-3">{it.size}</td>
                    <td className="py-2 pr-3">
                      {[SLEEVE_LABEL[it.sleeve], COLLAR_LABEL[it.collar], it.buttons && `Kancing: ${it.buttons}`]
                        .filter(Boolean)
                        .join(" · ")}
                    </td>
                    <td className="py-2 pr-3">{it.material || "—"}</td>
                    <td className="py-2 pr-3">{it.printType || "—"}</td>
                    <td className="py-2 pr-3 text-right">
                      {it.qty}
                      {it.bonusQty > 0 && <span className="block text-xs text-muted">+{it.bonusQty} bonus</span>}
                    </td>
                    <td className="py-2 pr-3 text-right">{rp(unitPriceOf(it))}</td>
                    <td className="py-2 text-right">{rp(lineTotalOf(it))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="space-y-2">
            <h3 className="text-sm font-semibold">Pembayaran</h3>
            {data.payments.length === 0 ? (
              <p className="text-sm text-muted">Belum ada pembayaran.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-separator text-muted">
                    <tr>
                      <th className="py-2 pr-3 font-medium">Tanggal</th>
                      <th className="py-2 pr-3 font-medium">Metode</th>
                      <th className="py-2 pr-3 font-medium">Catatan</th>
                      <th className="py-2 pr-3 text-right font-medium">Jumlah</th>
                      <th className="py-2 text-right font-medium"><span className="sr-only">Aksi</span></th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.payments.map((p) => (
                      <tr key={p.id} className="border-b border-separator last:border-0">
                        <td className="py-2 pr-3">{tanggal(p.paidAt)}</td>
                        <td className="py-2 pr-3">{METHOD_LABEL[p.method]}</td>
                        <td className="py-2 pr-3 text-muted">{p.note || "—"}</td>
                        <td className={`py-2 pr-3 text-right ${p.voidedAt ? "text-muted line-through" : ""}`}>
                          {rp(p.amount)}
                        </td>
                        <td className="py-2 text-right">
                          {p.voidedAt ? (
                            <span className="text-xs text-muted">Dibatalkan</span>
                          ) : (
                            <button
                              type="button"
                              disabled={voidPay.isPending}
                              onClick={() => askVoid(p)}
                              className="border-2 border-danger px-2 py-1 text-sm font-bold text-danger disabled:opacity-50"
                            >
                              Batalkan
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {voidPay.error && (
              <p role="alert" className="text-sm text-danger">
                {voidPay.error.message}
              </p>
            )}
          </div>
        </section>

        <aside className="space-y-4 border-t-4 border-primary bg-surface p-6">
          <div className="flex items-center gap-2 text-sm font-medium">
            <span aria-hidden className={`size-2 rounded-full ${STATUS_DOT[data.status]}`} />
            {STATUS_LABEL[data.status]}
          </div>

          <dl className="space-y-2 text-sm">
            <Info label="Status bayar" value={PAY_LABEL[data.payStatus]} className="flex justify-between gap-4" />
            <Info label="Total" value={rp(data.total)} className="flex justify-between gap-4" />
            <Info label="Dibayar" value={rp(data.paid)} className="flex justify-between gap-4" />
            <Info label="Sisa tagihan" value={rp(sisa)} className="flex justify-between gap-4" />
          </dl>

          {!final && (
            <div className="space-y-2">
              {NEXT_STATUS[data.status].map((to) => (
                <button
                  key={to}
                  type="button"
                  disabled={move.isPending}
                  onClick={() => askMove(to)}
                  className={`w-full px-3 py-2 text-base ${
                    to === "BATAL"
                      ? "border-2 border-danger font-bold text-danger"
                      : to === primary
                        ? "btn-primary"
                        : "border-2 border-foreground bg-background"
                  }`}
                >
                  {to === "BATAL" ? "Batalkan pesanan" : `Pindah ke ${STATUS_LABEL[to]}`}
                </button>
              ))}
            </div>
          )}

          {data.status !== "BATAL" && (
            <div className="border-t border-separator pt-4">
              <PaymentForm
                sisa={sisa}
                pending={pay.isPending}
                fields={payFields}
                onSubmit={(input) => pay.mutateAsync(input)}
              />
              {pay.error && !(pay.error instanceof ApiError && Object.keys(payFields).length) && (
                <p role="alert" className="mt-2 text-sm text-danger">
                  {pay.error.message}
                </p>
              )}
            </div>
          )}

          {move.error && (
            <p role="alert" className="text-sm text-danger">
              {move.error.message}
            </p>
          )}
          {remove.error && (
            <p role="alert" className="text-sm text-danger">
              {remove.error.message}
            </p>
          )}
        </aside>
      </div>

      {formOpen && (
        <OrderForm code={data.code} initial={toInput(data)} onClose={() => setFormOpen(false)} />
      )}
    </>
  );
}

function Info({ label, value, className = "" }: { label: string; value: string; className?: string }) {
  return (
    <div className={className}>
      <dt className="text-muted">{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}

function Notice({ text }: { text: string }) {
  return (
    <div className="p-6">
      <p className="text-muted">{text}</p>
      <Link href="/orders" className="mt-2 inline-block text-sm text-accent">
        Kembali ke Pesanan
      </Link>
    </div>
  );
}
