import type { QueryClient } from "@tanstack/react-query";

// Setiap tulis pesanan mengubah daftar, detail, dashboard, riwayat, pelanggan, dan sampah.
export function invalidateOrders(qc: QueryClient) {
  for (const key of ["orders", "order", "dashboard", "history", "customers", "trash"]) {
    qc.invalidateQueries({ queryKey: [key] });
  }
}
