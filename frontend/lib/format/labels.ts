import type { EventType, Method, PayStatus, Status } from "@/lib/api/mock";

export const STATUS_LABEL: Record<Status, string> = {
  BARU: "Baru",
  DIPROSES: "Diproses",
  SIAP_DIAMBIL: "Siap Diambil",
  SELESAI: "Selesai",
  BATAL: "Batal",
};

export const STATUS_DOT: Record<Status, string> = {
  BARU: "bg-status-baru",
  DIPROSES: "bg-status-diproses",
  SIAP_DIAMBIL: "bg-status-siap",
  SELESAI: "bg-status-selesai",
  BATAL: "bg-status-batal",
};

export const PAY_LABEL: Record<PayStatus, string> = {
  BELUM_BAYAR: "Belum Bayar",
  DP: "DP",
  LUNAS: "Lunas",
};

export const METHOD_LABEL: Record<Method, string> = {
  TUNAI: "Tunai",
  TRANSFER: "Transfer",
  LAINNYA: "Lainnya",
};

export const EVENT_LABEL: Record<EventType, string> = {
  ORDER_CREATED: "Pesanan dibuat",
  ORDER_UPDATED: "Pesanan diubah",
  STATUS_CHANGED: "Status berubah",
  PAYMENT_ADDED: "Pembayaran masuk",
  PAYMENT_VOIDED: "Pembayaran dibatalkan",
  ORDER_DELETED: "Dipindah ke Sampah",
  ORDER_RESTORED: "Dipulihkan",
};
