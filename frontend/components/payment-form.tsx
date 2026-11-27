"use client";

import { useState } from "react";
import { METHODS, type Method, type PaymentInput } from "@/lib/api/mock";
import { todayIso } from "@/lib/api/period";
import { rp } from "@/lib/format";
import { METHOD_LABEL } from "@/lib/format/labels";
import { Field } from "@/components/order-form";

const INPUT =
  "w-full border-2 border-foreground bg-background px-3 py-2 text-base outline-none";

type Props = {
  sisa: number;
  pending: boolean;
  fields: Record<string, string>;
  onSubmit: (input: PaymentInput) => Promise<unknown>;
};

// Form dikosongkan hanya setelah pembayaran tersimpan. Jika gagal, isi tetap ada.
export function PaymentForm({ sisa, pending, fields, onSubmit }: Props) {
  const [amount, setAmount] = useState(0);
  const [method, setMethod] = useState<Method>("TRANSFER");
  const [paidAt, setPaidAt] = useState(todayIso());
  const [note, setNote] = useState("");

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await onSubmit({ amount, method, paidAt, note });
      setAmount(0);
      setNote("");
    } catch {
      // Error ditampilkan oleh induk lewat prop fields dan pesan.
    }
  };

  return (
    <form onSubmit={submit} className="space-y-3">
      <h3 className="text-sm font-semibold">Catat pembayaran</h3>
      <Field label="Jumlah (Rp)" error={fields.amount}>
        <input
          type="number"
          inputMode="numeric"
          min={1}
          step={1}
          className={INPUT}
          value={amount || ""}
          onChange={(e) => setAmount(Number(e.target.value))}
        />
      </Field>
      {sisa > 0 && (
        <button type="button" onClick={() => setAmount(sisa)} className="btn-secondary">
          Isi sisa tagihan ({rp(sisa)})
        </button>
      )}
      <Field label="Metode" error={fields.method}>
        <select className={INPUT} value={method} onChange={(e) => setMethod(e.target.value as Method)}>
          {METHODS.map((m) => (
            <option key={m} value={m}>
              {METHOD_LABEL[m]}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Tanggal bayar" error={fields.paidAt}>
        <input type="date" className={INPUT} value={paidAt} onChange={(e) => setPaidAt(e.target.value)} />
      </Field>
      <Field label="Catatan">
        <input className={INPUT} value={note} onChange={(e) => setNote(e.target.value)} />
      </Field>
      <button
        type="submit"
        disabled={pending}
        className="btn-primary w-full"
      >
        Simpan pembayaran
      </button>
    </form>
  );
}
