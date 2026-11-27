import assert from "node:assert/strict";
import { toCsv } from "../format/csv.ts";
import {
  ApiError,
  addPayment,
  changeStatus,
  deleteOrder,
  exportBackup,
  getOrder,
  listCustomers,
  listEvents,
  listOrders,
  listTrash,
  restoreBackup,
  restoreOrder,
  saveOrder,
  voidPayment,
  type OrderFilter,
  type OrderInput,
} from "./mock.ts";

const f = (query: string, status: OrderFilter["status"] = "SEMUA") =>
  listOrders({ query, status, page: 1 });
const apiErr = (code: string) => (e: unknown) => e instanceof ApiError && e.code === code;

// daftar dan filter (data contoh)
const seed = await f("");
assert.equal(seed.total, 7);
assert.equal(seed.rows[0].code, "JRS-202611-0003"); // terbaru di atas
assert.equal(seed.rows.find((r) => r.code === "JRS-202611-0002")?.payStatus, "DP");
assert.equal(seed.rows.find((r) => r.code === "JRS-202609-0001")?.payStatus, "LUNAS");
assert.equal(seed.rows.find((r) => r.code === "JRS-202611-0003")?.payStatus, "BELUM_BAYAR");
assert.equal((await f("", "DIPROSES")).total, 1);
assert.equal((await f("garuda")).total, 2);
assert.equal((await f("  GARUDA  ")).total, 2);
assert.equal((await f("202611")).total, 3);
assert.equal((await listOrders({ query: "", status: "SEMUA", page: 2 })).rows.length, 0);

// pelanggan: hanya pesanan non-batal, sisa tagihan = total − dibayar
assert.deepEqual((await listCustomers()).find((c) => c.name === "Tim Garuda FC"), {
  name: "Tim Garuda FC",
  orderCount: 2,
  receivable: 750000,
});

// validasi: item kosong dan qty nol ditolak, tidak ada yang tersimpan
const draft: OrderInput = {
  customer: "Tim Baru",
  orderDate: "2026-11-20",
  dueDate: "",
  shippingAddress: "Jl. Merdeka 1",
  notes: "",
  items: [
    { model: "Jersey Tim", size: "L", playerName: "", playerNumber: "", material: "Dryfit", printType: "Plastisol", sleeve: "PENDEK", collar: "BIASA", buttons: "", bonusQty: 0, qty: 2, unitPrice: 60000, notes: "" },
  ],
};
await assert.rejects(saveOrder(null, { ...draft, items: [] }), (e: unknown) => apiErr("VALIDATION_ERROR")(e) && "items" in (e as ApiError).fields);
await assert.rejects(saveOrder(null, { ...draft, items: [{ ...draft.items[0], qty: 0 }] }), (e: unknown) => "items[0].qty" in ((e as ApiError).fields ?? {}));
assert.equal((await f("")).total, 7);

// buat: kode berurutan, total = Σ qty × harga, tercatat di riwayat
const created = await saveOrder(null, draft);
assert.equal(created.code, "JRS-202611-0004");
assert.equal(created.total, 120000);
assert.equal(created.status, "BARU");
assert.equal((await f("")).total, 8);
assert.equal((await listEvents({ type: "ORDER_CREATED", page: 1 })).rows[0].orderCode, created.code);

// transisi: BARU → SELESAI ditolak; BARU → DIPROSES tercatat dengan status lama dan baru
await assert.rejects(changeStatus(created.code, "SELESAI"), apiErr("INVALID_TRANSITION"));
assert.equal((await changeStatus(created.code, "DIPROSES")).status, "DIPROSES");
const st = (await listEvents({ type: "STATUS_CHANGED", page: 1 })).rows[0];
assert.deepEqual([st.from, st.to], ["BARU", "DIPROSES"]);

// hapus → Sampah; pesanan di Sampah tidak bisa diubah; pulihkan
await deleteOrder(created.code);
assert.equal((await f("")).total, 7);
assert.equal((await listTrash())[0].code, created.code);
await assert.rejects(saveOrder(created.code, draft), apiErr("NOT_FOUND"));
await restoreOrder(created.code);
assert.equal((await f("")).total, 8);
assert.equal((await listTrash()).length, 0);
assert.equal((await listEvents({ type: "ORDER_RESTORED", page: 1 })).rows[0].orderCode, created.code);

// batal: pesanan final tidak bisa diubah
await changeStatus(created.code, "BATAL");
await assert.rejects(saveOrder(created.code, draft), apiErr("INVALID_TRANSITION"));

// CSV: sel berawalan rumus diberi apostrof, tanda kutip di-escape
assert.equal(
  toCsv(["Nama"], [['=HYPERLINK("x")'], ['Budi "B"']]),
  '"Nama"\r\n"\'=HYPERLINK(""x"")"\r\n"Budi ""B"""',
);
// pembayaran: lebih bayar minta konfirmasi, lalu bisa dibatalkan tanpa menghapus
await assert.rejects(addPayment("JRS-202611-0003", { amount: 0, method: "TUNAI", paidAt: "2026-11-20", note: "" }), apiErr("VALIDATION_ERROR"));
await assert.rejects(addPayment("JRS-202611-0003", { amount: 700000, method: "TRANSFER", paidAt: "2026-11-20", note: "" }), apiErr("OVERPAYMENT"));
const paid = await addPayment("JRS-202611-0003", { amount: 700000, method: "TRANSFER", paidAt: "2026-11-20", note: "" }, true);
assert.equal(paid.payStatus, "LUNAS");
assert.equal((await getOrder("JRS-202611-0003")).payments.length, 1);
const pmt = paid.payments[0];
const voided = await voidPayment(pmt.id, "salah input");
assert.equal(voided.payStatus, "BELUM_BAYAR");
assert.equal(voided.payments.length, 1); // tidak dihapus
assert.ok(voided.payments[0].voidedAt);
await assert.rejects(voidPayment(pmt.id, "lagi"), apiErr("VALIDATION_ERROR"));
assert.equal((await listEvents({ type: "PAYMENT_VOIDED", page: 1 })).rows[0].orderCode, "JRS-202611-0003");

// cadangan: ekspor lalu pulihkan menghasilkan data yang sama; berkas asing ditolak
const before = await listOrders({ query: "", status: "SEMUA", page: 1 });
await restoreBackup(exportBackup());
assert.deepEqual(await listOrders({ query: "", status: "SEMUA", page: 1 }), before);
await assert.rejects(restoreBackup('{"app":"Lain"}'), apiErr("VALIDATION_ERROR"));
await assert.rejects(restoreBackup("bukan json"), apiErr("VALIDATION_ERROR"));

console.log("orders ok");
