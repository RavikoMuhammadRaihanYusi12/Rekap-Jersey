import { periodRange, type Period } from "./period.ts";
import { lineTotalOf, type Collar, type Sleeve } from "./pricing.ts";

export type Status = "BARU" | "DIPROSES" | "SIAP_DIAMBIL" | "SELESAI" | "BATAL";
export type PayStatus = "BELUM_BAYAR" | "DP" | "LUNAS";
export type Method = "TUNAI" | "TRANSFER" | "LAINNYA";
export const METHODS: Method[] = ["TUNAI", "TRANSFER", "LAINNYA"];
export const SIZES = ["S", "M", "L", "XL", "2XL", "3XL", "Anak"] as const;

export type ItemInput = {
  model: string;
  size: string;
  sleeve: Sleeve;
  collar: Collar;
  buttons: string;
  bonusQty: number;
  playerName: string;
  playerNumber: string;
  material: string;
  printType: string;
  qty: number;
  unitPrice: number;
  notes: string;
};

export type OrderInput = {
  downPayment?: number;
  customer: string;
  orderDate: string;
  dueDate: string;
  shippingAddress: string;
  notes: string;
  items: ItemInput[];
};

export type OrderRow = {
  code: string;
  customer: string;
  orderDate: string;
  dueDate: string;
  status: Status;
  total: number;
  paid: number;
  payStatus: PayStatus;
};

export type PaymentInput = { amount: number; method: Method; paidAt: string; note: string };
export type PaymentRow = PaymentInput & { id: number; code: string; voidedAt: string | null };

export type OrderDetail = OrderRow &
  Pick<OrderInput, "shippingAddress" | "notes" | "items"> & { payments: PaymentRow[] };
export type OrderFilter = { query: string; status: Status | "SEMUA"; page: number };
export type OrderPage = { rows: OrderRow[]; total: number };
export type DashboardKpi = {
  orderCount: number;
  revenue: number;
  cashIn: number;
  receivable: number;
};

export type EventType =
  | "ORDER_CREATED"
  | "ORDER_UPDATED"
  | "STATUS_CHANGED"
  | "PAYMENT_ADDED"
  | "PAYMENT_VOIDED"
  | "ORDER_DELETED"
  | "ORDER_RESTORED";
export type OrderEvent = {
  id: number;
  orderCode: string;
  type: EventType;
  at: string;
  detail: string;
  from?: Status;
  to?: Status;
};
export type EventFilter = { type: EventType | "SEMUA"; page: number };
export type CustomerRow = { name: string; orderCount: number; receivable: number };
export type TrashRow = { code: string; customer: string; total: number; deletedAt: string };
export type ExportRow = {
  code: string;
  orderDate: string;
  customer: string;
  status: Status;
  model: string;
  size: string;
  playerName: string;
  playerNumber: string;
  material: string;
  printType: string;
  qty: number;
  unitPrice: number;
  subtotal: number;
};

export class ApiError extends Error {
  code: string;
  fields: Record<string, string>;
  constructor(code: string, message: string, fields: Record<string, string> = {}) {
    super(message);
    this.code = code;
    this.fields = fields;
  }
}

// Transisi status (PRD 7.8). UI memakai tabel ini juga agar tombol selalu sesuai aturan.
export const NEXT_STATUS: Record<Status, Status[]> = {
  BARU: ["DIPROSES", "BATAL"],
  DIPROSES: ["SIAP_DIAMBIL", "BARU", "BATAL"],
  SIAP_DIAMBIL: ["SELESAI", "DIPROSES", "BATAL"],
  SELESAI: [],
  BATAL: [],
};

type Order = OrderInput & { code: string; status: Status; deletedAt: string | null };

// ponytail: data contoh dan penyimpanan di memori; reset saat app dimuat ulang.
// Upgrade: ganti isi setiap fungsi dengan pemanggilan Wails binding saat service Go siap, signature sama.
export const PAGE_SIZE = 50;
const BACKUP_VERSION = 1;

const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
const itemTotal = (i: ItemInput) => lineTotalOf(i);
const totalOf = (items: ItemInput[]) => sum(items.map(itemTotal));
const rupiah = (n: number) => `Rp ${n.toLocaleString("id-ID")}`;

const seedItem = (model: string, size: string, qty: number, unitPrice: number): ItemInput => ({
  model,
  size,
  playerName: "",
  playerNumber: "",
  material: "",
  printType: "",
  sleeve: "PENDEK",
  collar: "BIASA",
  buttons: "",
  bonusQty: 0,
  qty,
  unitPrice,
  notes: "",
});

const mk = (
  code: string,
  customer: string,
  orderDate: string,
  dueDate: string,
  status: Status,
  items: ItemInput[],
): Order => ({
  code,
  customer,
  orderDate,
  dueDate,
  status,
  shippingAddress: "",
  notes: "",
  items,
  deletedAt: null,
});

const orders: Order[] = [
  mk("JRS-202608-0001", "SMA 3 Bandung", "2026-08-03", "2026-08-20", "SELESAI", [seedItem("Jersey Sekolah", "M", 10, 75000)]),
  mk("JRS-202609-0001", "Tim Garuda FC", "2026-09-14", "2026-10-01", "SELESAI", [seedItem("Jersey Tim", "L", 14, 150000)]),
  mk("JRS-202610-0001", "Budi Santoso", "2026-10-08", "2026-10-25", "SELESAI", [seedItem("Jersey Custom", "XL", 12, 150000)]),
  mk("JRS-202610-0002", "Komunitas Lari Kita", "2026-10-20", "2026-11-05", "BATAL", [seedItem("Jersey Lari", "L", 9, 50000)]),
  mk("JRS-202611-0001", "Tim Rajawali", "2026-11-02", "2026-11-15", "SELESAI", [seedItem("Jersey Tim", "M", 10, 90000)]),
  mk("JRS-202611-0002", "Tim Garuda FC", "2026-11-05", "2026-11-25", "DIPROSES", [seedItem("Jersey Tim", "S", 25, 50000)]),
  mk("JRS-202611-0003", "Sari Wijaya", "2026-11-10", "2026-12-05", "BARU", [seedItem("Jersey Custom", "M", 12, 50000)]),
];

const payments: PaymentRow[] = [];
let nextPaymentId = 1;
const seedPay = (code: string, amount: number, paidAt: string) =>
  payments.push({ id: nextPaymentId++, code, amount, method: "TRANSFER", paidAt, note: "", voidedAt: null });
seedPay("JRS-202608-0001", 750000, "2026-08-05");
seedPay("JRS-202609-0001", 1000000, "2026-09-15");
seedPay("JRS-202609-0001", 1100000, "2026-10-02");
seedPay("JRS-202610-0001", 1800000, "2026-10-10");
seedPay("JRS-202611-0001", 900000, "2026-11-03");
seedPay("JRS-202611-0002", 500000, "2026-11-06");

// Riwayat append-only (PRD 6.3): hanya ada push, tidak ada ubah atau hapus.
const events: OrderEvent[] = [];

function record(
  orderCode: string,
  type: EventType,
  detail = "",
  extra: { from?: Status; to?: Status } = {},
  when = new Date().toISOString(),
): void {
  events.push({ id: events.length + 1, orderCode, type, at: when, detail, ...extra });
}

for (const o of orders) {
  record(o.code, "ORDER_CREATED", `Pesanan dibuat untuk ${o.customer}`, {}, `${o.orderDate}T09:00:00+07:00`);
}
for (const p of payments) {
  record(p.code, "PAYMENT_ADDED", `Pembayaran ${rupiah(p.amount)}`, {}, `${p.paidAt}T10:00:00+07:00`);
}

const isActive = (p: PaymentRow) => p.voidedAt === null;
const paidOf = (code: string) =>
  sum(payments.filter((p) => p.code === code && isActive(p)).map((p) => p.amount));

function payStatusOf(paid: number, total: number): PayStatus {
  if (paid <= 0) return "BELUM_BAYAR";
  return paid < total ? "DP" : "LUNAS";
}

function rowOf(o: Order): OrderRow {
  const total = totalOf(o.items);
  const paid = paidOf(o.code);
  return {
    code: o.code,
    customer: o.customer,
    orderDate: o.orderDate,
    dueDate: o.dueDate,
    status: o.status,
    total,
    paid,
    payStatus: payStatusOf(paid, total),
  };
}

function detailOf(o: Order): OrderDetail {
  return {
    ...rowOf(o),
    shippingAddress: o.shippingAddress,
    notes: o.notes,
    items: o.items.map((i) => ({ ...i })),
    payments: payments.filter((p) => p.code === o.code).map((p) => ({ ...p })),
  };
}

function find(code: string): Order {
  const o = orders.find((x) => x.code === code);
  if (!o) throw new ApiError("NOT_FOUND", "Pesanan tidak ditemukan.");
  return o;
}

// Pesanan di Sampah tidak bisa diubah sebelum dipulihkan.
function editable(code: string): Order {
  const o = find(code);
  if (o.deletedAt) throw new ApiError("NOT_FOUND", "Pesanan ada di Sampah. Pulihkan dulu untuk mengubahnya.");
  return o;
}

function nextCode(orderDate: string): string {
  const prefix = `JRS-${orderDate.slice(0, 4)}${orderDate.slice(5, 7)}-`;
  const used = orders
    .filter((o) => o.code.startsWith(prefix))
    .map((o) => Number(o.code.slice(prefix.length)));
  return prefix + String(Math.max(0, ...used) + 1).padStart(4, "0");
}

function validate(input: OrderInput): Record<string, string> {
  const f: Record<string, string> = {};
  if (!input.customer.trim()) f.customer = "Nama pelanggan wajib diisi.";
  if (!input.orderDate) f.orderDate = "Tanggal pesan wajib diisi.";
  if (input.dueDate && input.orderDate && input.dueDate < input.orderDate) {
    f.dueDate = "Tenggat tidak boleh sebelum tanggal pesan.";
  }
  if (input.items.length === 0) f.items = "Minimal satu item.";
  input.items.forEach((it, i) => {
    if (!it.model.trim()) f[`items[${i}].model`] = "Wajib diisi.";
    if (!(SIZES as readonly string[]).includes(it.size)) f[`items[${i}].size`] = "Pilih ukuran.";
    if (!Number.isInteger(it.qty) || it.qty < 1) f[`items[${i}].qty`] = "Minimal 1.";
    if (!Number.isInteger(it.unitPrice) || it.unitPrice < 0) {
      f[`items[${i}].unitPrice`] = "Harus bilangan bulat, minimal 0.";
    }
  });
  return f;
}

export async function listOrders(f: OrderFilter): Promise<OrderPage> {
  const q = f.query.trim().toLowerCase();
  const rows = orders
    .filter((o) => o.deletedAt === null)
    .map(rowOf)
    .filter(
      (r) =>
        (f.status === "SEMUA" || r.status === f.status) &&
        (!q || r.code.toLowerCase().includes(q) || r.customer.toLowerCase().includes(q)),
    )
    .sort((a, b) => b.orderDate.localeCompare(a.orderDate));
  const start = (f.page - 1) * PAGE_SIZE;
  return { rows: rows.slice(start, start + PAGE_SIZE), total: rows.length };
}

export async function getOrder(code: string): Promise<OrderDetail> {
  return detailOf(find(code));
}

// code null = pesanan baru.
export async function saveOrder(code: string | null, input: OrderInput): Promise<OrderDetail> {
  const fields = validate(input);
  if (Object.keys(fields).length > 0) throw new ApiError("VALIDATION_ERROR", "Data tidak valid.", fields);
  const items = input.items.map((i) => ({ ...i }));

  if (code === null) {
    const dp = input.downPayment ?? 0;
    if (dp < 0 || dp > totalOf(items)) {
      throw new ApiError("VALIDATION_ERROR", "Data tidak valid.", {
        downPayment: "DP harus antara 0 dan total pesanan.",
      });
    }
    const o: Order = { ...input, items, code: nextCode(input.orderDate), status: "BARU", deletedAt: null };
    orders.push(o);
    record(o.code, "ORDER_CREATED", `Pesanan dibuat untuk ${o.customer}`);
    if (dp > 0) {
      payments.push({
        id: nextPaymentId++,
        code: o.code,
        amount: dp,
        method: "TRANSFER",
        paidAt: input.orderDate,
        note: "DP",
        voidedAt: null,
      });
      record(o.code, "PAYMENT_ADDED", `Pembayaran ${rupiah(dp)} (TRANSFER)`);
    }
    return detailOf(o);
  }

  const o = editable(code);
  if (o.status === "SELESAI" || o.status === "BATAL") {
    throw new ApiError("INVALID_TRANSITION", "Pesanan sudah final dan tidak bisa diubah.");
  }
  Object.assign(o, input, { items });
  record(code, "ORDER_UPDATED", "Data pesanan diubah");
  return detailOf(o);
}

export async function changeStatus(code: string, to: Status): Promise<OrderDetail> {
  const o = editable(code);
  if (!NEXT_STATUS[o.status].includes(to)) {
    throw new ApiError("INVALID_TRANSITION", "Pindah status ini tidak diizinkan.");
  }
  const from = o.status;
  o.status = to;
  record(code, "STATUS_CHANGED", "", { from, to });
  return detailOf(o);
}

// Pembayaran lebih dari sisa tagihan butuh confirmOver (FR-10: peringatan, bukan blokir keras).
export async function addPayment(code: string, input: PaymentInput, confirmOver = false): Promise<OrderDetail> {
  const o = editable(code);
  if (o.status === "BATAL") throw new ApiError("INVALID_TRANSITION", "Pesanan batal tidak menerima pembayaran.");

  const fields: Record<string, string> = {};
  if (!Number.isInteger(input.amount) || input.amount <= 0) fields.amount = "Jumlah harus bilangan bulat lebih dari 0.";
  if (!METHODS.includes(input.method)) fields.method = "Pilih metode pembayaran.";
  if (!input.paidAt) fields.paidAt = "Tanggal wajib diisi.";
  if (Object.keys(fields).length > 0) throw new ApiError("VALIDATION_ERROR", "Data pembayaran tidak valid.", fields);

  const sisa = Math.max(0, totalOf(o.items) - paidOf(code));
  if (input.amount > sisa && !confirmOver) {
    throw new ApiError("OVERPAYMENT", `Jumlah melebihi sisa tagihan ${rupiah(sisa)}. Lanjutkan jika ini kelebihan bayar.`);
  }

  payments.push({
    id: nextPaymentId++,
    code,
    amount: input.amount,
    method: input.method,
    paidAt: input.paidAt,
    note: input.note,
    voidedAt: null,
  });
  record(code, "PAYMENT_ADDED", `Pembayaran ${rupiah(input.amount)} (${input.method})`);
  return detailOf(o);
}

// Pembayaran tidak dihapus, hanya ditandai batal (FR-12).
export async function voidPayment(id: number, reason: string): Promise<OrderDetail> {
  const p = payments.find((x) => x.id === id);
  if (!p) throw new ApiError("NOT_FOUND", "Pembayaran tidak ditemukan.");
  const o = editable(p.code);
  if (!reason.trim()) throw new ApiError("VALIDATION_ERROR", "Alasan wajib diisi.", { reason: "Alasan wajib diisi." });
  if (p.voidedAt) throw new ApiError("VALIDATION_ERROR", "Pembayaran ini sudah dibatalkan.");
  p.voidedAt = new Date().toISOString();
  record(p.code, "PAYMENT_VOIDED", `Dibatalkan: ${reason.trim()} (${rupiah(p.amount)})`);
  return detailOf(o);
}

export async function deleteOrder(code: string): Promise<void> {
  const o = find(code);
  if (o.deletedAt) throw new ApiError("NOT_FOUND", "Pesanan sudah ada di Sampah.");
  o.deletedAt = new Date().toISOString();
  record(code, "ORDER_DELETED", "Dipindahkan ke Sampah");
}

export async function restoreOrder(code: string): Promise<void> {
  const o = find(code);
  if (!o.deletedAt) throw new ApiError("NOT_FOUND", "Pesanan tidak ada di Sampah.");
  o.deletedAt = null;
  record(code, "ORDER_RESTORED", "Dipulihkan dari Sampah");
}

export async function listTrash(): Promise<TrashRow[]> {
  return orders
    .filter((o) => o.deletedAt !== null)
    .map((o) => ({
      code: o.code,
      customer: o.customer,
      total: totalOf(o.items),
      deletedAt: o.deletedAt ?? "",
    }))
    .sort((a, b) => b.deletedAt.localeCompare(a.deletedAt));
}

export async function listEvents(f: EventFilter): Promise<{ rows: OrderEvent[]; total: number }> {
  const rows = events
    .filter((e) => f.type === "SEMUA" || e.type === f.type)
    .sort((a, b) => Date.parse(b.at) - Date.parse(a.at) || b.id - a.id);
  const start = (f.page - 1) * PAGE_SIZE;
  return { rows: rows.slice(start, start + PAGE_SIZE), total: rows.length };
}

// ponytail: pelanggan diturunkan dari pesanan. Upgrade: tabel customers dengan telepon dan alamat saat CustomerService siap.
export async function listCustomers(): Promise<CustomerRow[]> {
  const byName = new Map<string, CustomerRow>();
  for (const o of orders) {
    if (o.deletedAt !== null || o.status === "BATAL") continue;
    const c = byName.get(o.customer) ?? { name: o.customer, orderCount: 0, receivable: 0 };
    c.orderCount += 1;
    c.receivable += Math.max(0, totalOf(o.items) - paidOf(o.code));
    byName.set(o.customer, c);
  }
  return [...byName.values()].sort((a, b) => a.name.localeCompare(b.name, "id"));
}

export async function dashboardSummary(period: Period): Promise<DashboardKpi> {
  const { from, to } = periodRange(period, new Date());
  const inRange = (d: string) => d >= from && d <= to;
  const live = orders.filter((o) => o.deletedAt === null && o.status !== "BATAL");
  const inPeriod = live.filter((o) => inRange(o.orderDate));
  return {
    orderCount: inPeriod.length,
    revenue: sum(inPeriod.map((o) => totalOf(o.items))),
    cashIn: sum(payments.filter((p) => isActive(p) && inRange(p.paidAt)).map((p) => p.amount)),
    receivable: sum(live.map((o) => Math.max(0, totalOf(o.items) - paidOf(o.code)))),
  };
}

// ponytail: ekspor per item dihitung di memori. Upgrade: query SQL dan ExportCSV di Go, pembayaran ikut diekspor.
export async function exportRows(period: Period): Promise<ExportRow[]> {
  const { from, to } = periodRange(period, new Date());
  return orders
    .filter((o) => o.deletedAt === null && o.orderDate >= from && o.orderDate <= to)
    .flatMap((o) =>
      o.items.map((i) => ({
        code: o.code,
        orderDate: o.orderDate,
        customer: o.customer,
        status: o.status,
        model: i.model,
        size: i.size,
        playerName: i.playerName,
        playerNumber: i.playerNumber,
        material: i.material,
        printType: i.printType,
        qty: i.qty,
        unitPrice: i.unitPrice,
        subtotal: itemTotal(i),
      })),
    );
}

type Backup = {
  app: "RekapJersey";
  version: number;
  createdAt: string;
  orders: Order[];
  payments: PaymentRow[];
  events: OrderEvent[];
};

export function exportBackup(): string {
  const b: Backup = {
    app: "RekapJersey",
    version: BACKUP_VERSION,
    createdAt: new Date().toISOString(),
    orders,
    payments,
    events,
  };
  return JSON.stringify(b, null, 2);
}

// ponytail: validasi hanya memeriksa kunci dan versi. Upgrade: integrity check dan versi skema di Go (PRD FR-25).
export async function restoreBackup(text: string): Promise<void> {
  const bad = () => new ApiError("VALIDATION_ERROR", "Berkas ini bukan cadangan RekapJersey yang didukung.");
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw bad();
  }
  const b = raw as Partial<Backup> | null;
  if (
    !b ||
    b.app !== "RekapJersey" ||
    b.version !== BACKUP_VERSION ||
    !Array.isArray(b.orders) ||
    !Array.isArray(b.payments) ||
    !Array.isArray(b.events)
  ) {
    throw bad();
  }
  orders.splice(0, orders.length, ...b.orders);
  payments.splice(0, payments.length, ...b.payments);
  events.splice(0, events.length, ...b.events);
  nextPaymentId = Math.max(0, ...payments.map((p) => p.id)) + 1;
}
