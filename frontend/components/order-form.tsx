"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  ApiError,
  SIZES,
  type ItemInput,
  type OrderDetail,
  type OrderInput,
} from "@/lib/api/mock";
import {
  COLLAR_LABEL,
  SLEEVE_LABEL,
  lineTotalOf,
  unitPriceOf,
  type Collar,
  type Sleeve,
} from "@/lib/api/pricing";
import { todayIso } from "@/lib/api/period";
import { saveOrder } from "@/lib/api/client";
import { invalidateOrders } from "@/lib/api/queries";
import { rp } from "@/lib/format";

const INPUT =
  "w-full border-2 border-foreground bg-background px-3 py-2 text-base outline-none";

function blankItem(): ItemInput {
  return {
    model: "",
    size: "M",
    sleeve: "PENDEK",
    collar: "BIASA",
    buttons: "",
    bonusQty: 0,
    playerName: "",
    playerNumber: "",
    material: "",
    printType: "",
    qty: 1,
    unitPrice: 0,
    notes: "",
  };
}

export function blankOrder(): OrderInput {
  return {
    customer: "",
    orderDate: todayIso(),
    dueDate: "",
    shippingAddress: "",
    notes: "",
    items: [blankItem()],
  };
}

export function toInput(o: OrderDetail): OrderInput {
  return {
    customer: o.customer,
    orderDate: o.orderDate,
    dueDate: o.dueDate,
    shippingAddress: o.shippingAddress,
    notes: o.notes,
    items: o.items,
  };
}

export function Field({
  label,
  error,
  className = "",
  children,
}: {
  label: string;
  error?: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <label className={`flex flex-col gap-1 text-sm ${className}`}>
      <span className="text-muted">{label}</span>
      {children}
      {error && <span className="text-xs text-danger">{error}</span>}
    </label>
  );
}

type Props = { code: string | null; initial: OrderInput; onClose: () => void };

// Sheet modal (PRD 8.1). Esc menutup dialog secara native.
export function OrderForm({ code, initial, onClose }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const router = useRouter();
  const qc = useQueryClient();
  const [form, setForm] = useState<OrderInput>(initial);
  const [dpOn, setDpOn] = useState(false);
  // Centang "ada bonus" per item. Disimpan terpisah agar kolom jumlah tidak hilang saat kosong.
  const [bonusOn, setBonusOn] = useState<boolean[]>(() => initial.items.map((it) => it.bonusQty > 0));

  useEffect(() => {
    dialogRef.current?.showModal();
  }, []);

  const save = useMutation({
    mutationFn: () =>
      saveOrder(code, { ...form, downPayment: code === null && dpOn ? (form.downPayment ?? 0) : 0 }),
    onSuccess: (o) => {
      invalidateOrders(qc);
      dialogRef.current?.close();
      if (code === null) router.push(`/orders/view?id=${o.code}`);
    },
  });

  const fields: Record<string, string> = save.error instanceof ApiError ? save.error.fields : {};
  const hasFieldErrors = Object.keys(fields).length > 0;
  const banner = save.error && !hasFieldErrors ? save.error.message : null;

  const set = <K extends keyof OrderInput>(key: K, value: OrderInput[K]) =>
    setForm((f) => ({ ...f, [key]: value }));
  const setItem = (i: number, patch: Partial<ItemInput>) =>
    set(
      "items",
      form.items.map((it, j) => (j === i ? { ...it, ...patch } : it)),
    );
  const addItem = () => {
    set("items", [...form.items, blankItem()]);
    setBonusOn((f) => [...f, false]);
  };
  const dupItem = (i: number) => {
    set("items", [...form.items.slice(0, i + 1), { ...form.items[i] }, ...form.items.slice(i + 1)]);
    setBonusOn((f) => [...f.slice(0, i + 1), f[i], ...f.slice(i + 1)]);
  };
  const delItem = (i: number) => {
    set("items", form.items.filter((_, j) => j !== i));
    setBonusOn((f) => f.filter((_, j) => j !== i));
  };
  const toggleBonus = (i: number, on: boolean) => {
    setBonusOn((f) => f.map((v, j) => (j === i ? on : v)));
    setItem(i, { bonusQty: on ? Math.max(1, form.items[i].bonusQty) : 0 });
  };

  const total = form.items.reduce((a, it) => a + lineTotalOf(it), 0);

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      aria-labelledby="order-form-title"
      className="m-auto w-full max-w-3xl border-2 border-foreground bg-background p-0 text-foreground backdrop:bg-black/50"
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate();
        }}
        className="flex max-h-[85vh] flex-col"
      >
        <h2 id="order-form-title" className="border-b border-separator px-6 py-4 text-lg font-semibold">
          {code ? `Ubah ${code}` : "Pesanan Baru"}
        </h2>

        <div className="flex-1 space-y-5 overflow-y-auto p-6">
          {hasFieldErrors && (
            <p role="alert" className="text-sm text-danger">
              Periksa kolom yang ditandai.
            </p>
          )}
          {banner && (
            <p role="alert" className="text-sm text-danger">
              {banner}
            </p>
          )}

          <div className="grid gap-4 md:grid-cols-3">
            <Field label="Pelanggan" error={fields.customer} className="md:col-span-3">
              <input className={INPUT} value={form.customer} onChange={(e) => set("customer", e.target.value)} />
            </Field>
            <Field label="Tanggal pesan" error={fields.orderDate}>
              <input type="date" className={INPUT} value={form.orderDate} onChange={(e) => set("orderDate", e.target.value)} />
            </Field>
            <Field label="Tenggat" error={fields.dueDate}>
              <input type="date" className={INPUT} value={form.dueDate} onChange={(e) => set("dueDate", e.target.value)} />
            </Field>
            <Field label="Alamat kirim" className="md:col-span-3">
              <textarea rows={2} className={INPUT} value={form.shippingAddress} onChange={(e) => set("shippingAddress", e.target.value)} />
            </Field>
            <Field label="Catatan" className="md:col-span-3">
              <textarea rows={2} className={INPUT} value={form.notes} onChange={(e) => set("notes", e.target.value)} />
            </Field>
            {code === null && (
              <div className="space-y-2 md:col-span-3">
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" checked={dpOn} onChange={(e) => setDpOn(e.target.checked)} />
                  Pesanan ini DP
                </label>
                {dpOn && (
                  <Field label="Jumlah DP (Rp)" error={fields.downPayment}>
                    <input
                      type="number"
                      inputMode="numeric"
                      min={0}
                      step={1}
                      className={INPUT}
                      value={form.downPayment ?? ""}
                      onChange={(e) => set("downPayment", Number(e.target.value))}
                    />
                  </Field>
                )}
              </div>
            )}
          </div>

          <div className="space-y-3">
            <h3 className="text-sm font-semibold">Item</h3>
            {fields.items && <p className="text-xs text-danger">{fields.items}</p>}

            {form.items.map((it, i) => (
              <fieldset key={i} className="border-2 border-foreground p-4">
                <legend className="px-1 text-xs text-muted">Item {i + 1}</legend>
                <div className="grid gap-3 md:grid-cols-4">
                  <Field label="Model / tim" error={fields[`items[${i}].model`]} className="md:col-span-2">
                    <input className={INPUT} value={it.model} onChange={(e) => setItem(i, { model: e.target.value })} />
                  </Field>
                  <Field label="Ukuran" error={fields[`items[${i}].size`]}>
                    <select className={INPUT} value={it.size} onChange={(e) => setItem(i, { size: e.target.value })}>
                      {SIZES.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field label="Qty" error={fields[`items[${i}].qty`]}>
                    <input
                      type="number"
                      inputMode="numeric"
                      min={1}
                      step={1}
                      className={INPUT}
                      value={it.qty || ""}
                      onChange={(e) => setItem(i, { qty: Number(e.target.value) })}
                    />
                  </Field>
                  <Field label="Lengan" error={fields[`items[${i}].sleeve`]}>
                    <select
                      className={INPUT}
                      value={it.sleeve}
                      onChange={(e) => setItem(i, { sleeve: e.target.value as Sleeve })}
                    >
                      {(Object.keys(SLEEVE_LABEL) as Sleeve[]).map((s) => (
                        <option key={s} value={s}>
                          {SLEEVE_LABEL[s]}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field label="Kerah" error={fields[`items[${i}].collar`]}>
                    <select
                      className={INPUT}
                      value={it.collar}
                      onChange={(e) => setItem(i, { collar: e.target.value as Collar })}
                    >
                      {(Object.keys(COLLAR_LABEL) as Collar[]).map((c) => (
                        <option key={c} value={c}>
                          {COLLAR_LABEL[c]}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field label="Kancing" className="md:col-span-2">
                    <input className={INPUT} value={it.buttons} onChange={(e) => setItem(i, { buttons: e.target.value })} />
                  </Field>
                  <Field label="Bahan">
                    <input className={INPUT} value={it.material} onChange={(e) => setItem(i, { material: e.target.value })} />
                  </Field>
                  <Field label="Jenis sablon">
                    <input className={INPUT} value={it.printType} onChange={(e) => setItem(i, { printType: e.target.value })} />
                  </Field>
                  <Field label="Harga satuan (Rp)" error={fields[`items[${i}].unitPrice`]} className="md:col-span-2">
                    <input
                      type="number"
                      inputMode="numeric"
                      min={0}
                      step={1}
                      className={INPUT}
                      value={it.unitPrice || ""}
                      onChange={(e) => setItem(i, { unitPrice: Number(e.target.value) })}
                    />
                  </Field>
                  <Field label="Catatan item" className="md:col-span-4">
                    <input className={INPUT} value={it.notes} onChange={(e) => setItem(i, { notes: e.target.value })} />
                  </Field>
                </div>

                <div className="mt-3 space-y-2 text-sm">
                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={bonusOn[i] ?? false}
                      onChange={(e) => toggleBonus(i, e.target.checked)}
                    />
                    Ada bonus jersey?
                  </label>
                  {bonusOn[i] && (
                    <Field label="Jumlah bonus" error={fields[`items[${i}].bonusQty`]} className="max-w-xs">
                      <input
                        type="number"
                        inputMode="numeric"
                        min={1}
                        step={1}
                        className={INPUT}
                        value={it.bonusQty || ""}
                        onChange={(e) => setItem(i, { bonusQty: Number(e.target.value) })}
                      />
                    </Field>
                  )}
                </div>

                <div className="mt-3 flex items-center justify-between text-sm">
                  <span className="text-muted">
                    Harga {rp(unitPriceOf(it))} · Subtotal {rp(lineTotalOf(it))}
                    {it.bonusQty > 0 && ` · Total produksi ${it.qty + it.bonusQty} pcs (termasuk ${it.bonusQty} bonus)`}
                  </span>
                  <div className="flex gap-2">
                    <button type="button" onClick={() => dupItem(i)} className="btn-secondary">
                      Duplikat
                    </button>
                    <button
                      type="button"
                      disabled={form.items.length === 1}
                      onClick={() => delItem(i)}
                      className="border-2 border-danger px-3 py-1 font-bold text-danger disabled:opacity-40"
                    >
                      Hapus
                    </button>
                  </div>
                </div>
              </fieldset>
            ))}

            <button type="button" onClick={addItem} className="btn-secondary">
              + Tambah item
            </button>
          </div>
        </div>

        <footer className="flex items-center justify-between gap-3 border-t border-separator px-6 py-4">
          <span className="text-sm text-muted">
            Total <strong className="text-foreground">{rp(total)}</strong>
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => dialogRef.current?.close()}
              className="border-2 border-foreground bg-background px-4 py-2 text-base font-bold"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={save.isPending}
              className="btn-primary"
            >
              Simpan
            </button>
          </div>
        </footer>
      </form>
    </dialog>
  );
}
