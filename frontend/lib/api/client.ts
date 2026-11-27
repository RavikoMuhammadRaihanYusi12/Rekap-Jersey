// Pilih sumber data: binding Wails di aplikasi desktop, data contoh di memori saat dibuka di browser (next dev).
// Halaman mengimpor fungsi dari sini. Tipe dan konstanta tetap dari mock.ts.
import { downloadFile } from "../download";
import { downloadCsv, toCsv } from "../format/csv";
import { STATUS_LABEL } from "../format/labels";
import * as desktop from "./desktop";
import * as mock from "./mock";
import { todayIso, type Period } from "./period";

export const isDesktop = typeof window !== "undefined" && "go" in window;
const core = isDesktop ? desktop : mock;

export const dashboardSummary = core.dashboardSummary;
export const listOrders = core.listOrders;
export const getOrder = core.getOrder;
export const saveOrder = core.saveOrder;
export const changeStatus = core.changeStatus;
export const deleteOrder = core.deleteOrder;
export const restoreOrder = core.restoreOrder;
export const listTrash = core.listTrash;
export const addPayment = core.addPayment;
export const voidPayment = core.voidPayment;
export const listEvents = core.listEvents;
export const listCustomers = core.listCustomers;

const HEADER = [
  "Kode",
  "Tanggal Pesan",
  "Pelanggan",
  "Status",
  "Model",
  "Ukuran",
  "Nama Punggung",
  "Nomor",
  "Bahan",
  "Jenis Sablon",
  "Qty",
  "Harga Satuan",
  "Subtotal",
];

const csvRow = (r: mock.ExportRow) => [
  r.code,
  r.orderDate,
  r.customer,
  STATUS_LABEL[r.status],
  r.model,
  r.size,
  r.playerName,
  r.playerNumber,
  r.material,
  r.printType,
  r.qty,
  r.unitPrice,
  r.subtotal,
];

// Di browser, CSV dibuat dan diunduh langsung. Di desktop, Go menulis berkas setelah dialog simpan.
export async function exportCsv(period: Period): Promise<number> {
  if (isDesktop) return desktop.exportCsv(period);
  const rows = await mock.exportRows(period);
  downloadCsv(`rekapjersey-${period}.csv`, toCsv(HEADER, rows.map(csvRow)));
  return rows.length;
}

export async function backupNow(): Promise<string> {
  if (isDesktop) return desktop.backupNow();
  downloadFile(`rekapjersey-backup-${todayIso()}.json`, [mock.exportBackup()], "application/json");
  return "Cadangan diunduh.";
}

// Pemulihan dari berkas JSON hanya di browser. Go belum punya pemulihan, jadi di desktop ini menolak.
export async function restoreFromFile(file: File): Promise<void> {
  if (isDesktop) {
    throw new mock.ApiError("NOT_AVAILABLE", "Pemulihan dari aplikasi desktop belum tersedia.");
  }
  downloadFile(`rekapjersey-sebelum-pulih-${todayIso()}.json`, [mock.exportBackup()], "application/json");
  await mock.restoreBackup(await file.text());
}
