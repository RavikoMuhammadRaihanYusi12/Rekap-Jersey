// Adapter ke binding Wails (lib/wailsjs). Dipakai hanya di dalam aplikasi desktop.
// Setiap hasil dipetakan ke tipe di mock.ts agar halaman tidak perlu tahu sumbernya.
import * as App from "../wailsjs/go/app/App";
import { app, service } from "../wailsjs/go/models";
import { rp } from "../format";
import type { Period } from "./period";
import type { Collar, Sleeve } from "./pricing";
import {
  ApiError,
  type CustomerRow,
  type DashboardKpi,
  type EventFilter,
  type EventType,
  type Method,
  type OrderDetail,
  type OrderEvent,
  type OrderFilter,
  type OrderInput,
  type OrderPage,
  type OrderRow,
  type PayStatus,
  type PaymentInput,
  type Status,
  type TrashRow,
} from "./mock";

async function call<T>(p: Promise<T>): Promise<T> {
  try {
    return await p;
  } catch (e) {
    throw toApiError(e);
  }
}

// Go mengembalikan error sebagai JSON {code, message, fields} (lihat internal/app/dto.go).
function toApiError(e: unknown): ApiError {
  const raw = typeof e === "string" ? e : e instanceof Error ? e.message : "";
  try {
    const j = JSON.parse(raw) as { code?: string; message?: string; fields?: Record<string, string> };
    if (j.code) return new ApiError(j.code, j.message ?? "", j.fields ?? {});
  } catch {
    // Bukan JSON: error tak terduga dari runtime Wails.
  }
  return new ApiError("INTERNAL", "Terjadi kesalahan. Coba lagi.");
}

function toRow(r: service.OrderRow): OrderRow {
  return {
    code: r.code,
    customer: r.customer,
    orderDate: r.orderDate,
    dueDate: r.dueDate,
    status: r.status as Status,
    payStatus: r.payStatus as PayStatus,
    total: r.total,
    paid: r.paid,
  };
}

function toDetail(d: service.OrderDetail): OrderDetail {
  return {
    ...toRow(d),
    shippingAddress: d.shippingAddress,
    notes: d.notes,
    items: d.items.map((i) => ({
      model: i.model,
      size: i.size,
      playerName: i.playerName,
      playerNumber: i.playerNumber,
      material: i.material,
      printType: i.printType,
      qty: i.qty,
      unitPrice: i.unitPrice,
      notes: i.notes,
      sleeve: i.sleeve as Sleeve,
      collar: i.collar as Collar,
      buttons: i.buttons,
      bonusQty: i.bonusQty,
    })),
    payments: d.payments.map((p) => ({
      id: p.id,
      code: d.code,
      amount: p.amount,
      method: p.method as Method,
      paidAt: p.paidAt,
      note: p.note,
      voidedAt: p.voidedAt || null,
    })),
  };
}

// Riwayat dari Go hanya membawa kode jenis dan payload JSON. Teksnya dibuat di sini.
function detailOf(type: string, payload: string): string {
  if (!payload) return "";
  const p = JSON.parse(payload) as { amount?: number; method?: string; reason?: string };
  if (type === "PAYMENT_ADDED") {
    return `Pembayaran ${rp(p.amount ?? 0)}${p.method ? ` (${p.method})` : ""}`;
  }
  if (type === "PAYMENT_VOIDED") {
    return `Dibatalkan: ${p.reason ?? ""} (${rp(p.amount ?? 0)})`;
  }
  return "";
}

export async function dashboardSummary(period: Period): Promise<DashboardKpi> {
  const k = await call(App.Dashboard(period));
  return { orderCount: k.orderCount, revenue: k.revenue, cashIn: k.cashIn, receivable: k.receivable };
}

export async function listOrders(f: OrderFilter): Promise<OrderPage> {
  const p = await call(
    App.ListOrders({ query: f.query, status: f.status === "SEMUA" ? "" : f.status, page: f.page }),
  );
  return { rows: p.rows.map(toRow), total: p.total };
}

export async function getOrder(code: string): Promise<OrderDetail> {
  return toDetail(await call(App.GetOrder(code)));
}

// code null berarti pesanan baru. Mengembalikan detail setelah disimpan.
export async function saveOrder(code: string | null, input: OrderInput): Promise<OrderDetail> {
  if (code === null) {
    const created = await call(App.CreateOrder(app.OrderInput.createFrom(input)));
    return getOrder(created);
  }
  await call(App.UpdateOrder(code, app.OrderInput.createFrom(input)));
  return getOrder(code);
}

export async function changeStatus(code: string, to: Status): Promise<OrderDetail> {
  await call(App.ChangeStatus(code, to));
  return getOrder(code);
}

export async function deleteOrder(code: string): Promise<void> {
  return call(App.DeleteOrder(code));
}

export async function restoreOrder(code: string): Promise<void> {
  return call(App.RestoreOrder(code));
}

export async function listTrash(): Promise<TrashRow[]> {
  const rows = await call(App.ListTrash());
  return rows.map((t) => ({ code: t.code, customer: t.customer, total: t.total, deletedAt: t.deletedAt }));
}

export async function addPayment(code: string, input: PaymentInput, confirmOver = false): Promise<OrderDetail> {
  await call(App.AddPayment(code, input, confirmOver));
  return getOrder(code);
}

export async function voidPayment(paymentId: number, reason: string): Promise<void> {
  return call(App.VoidPayment(paymentId, reason));
}

export async function listEvents(f: EventFilter): Promise<{ rows: OrderEvent[]; total: number }> {
  const p = await call(App.ListEvents(f.type === "SEMUA" ? "" : f.type, f.page));
  return {
    total: p.total,
    rows: p.rows.map((e) => ({
      id: e.id,
      orderCode: e.orderCode,
      type: e.eventType as EventType,
      at: e.at,
      detail: detailOf(e.eventType, e.payload),
      from: (e.fromStatus || undefined) as Status | undefined,
      to: (e.toStatus || undefined) as Status | undefined,
    })),
  };
}

export async function listCustomers(): Promise<CustomerRow[]> {
  const rows = await call(App.ListCustomers());
  return rows.map((c) => ({ name: c.name, orderCount: c.orderCount, receivable: c.receivable }));
}

// Membuka dialog simpan. Mengembalikan jumlah baris, 0 jika dibatalkan atau tidak ada data.
export async function exportCsv(period: Period): Promise<number> {
  return call(App.ExportCSV(period));
}

// Membuka dialog simpan. Mengembalikan pesan untuk pengguna.
export async function backupNow(): Promise<string> {
  const path = await call(App.BackupNow());
  return path ? `Cadangan disimpan: ${path}` : "Dibatalkan.";
}
