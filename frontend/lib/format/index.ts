export const rp = (n: number) => `Rp ${n.toLocaleString("id-ID")}`;

// Tanggal disimpan YYYY-MM-DD (tanggal lokal). Parsing dengan jam lokal agar tidak bergeser zona.
export const tanggal = (iso: string) =>
  new Date(`${iso}T00:00:00`).toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

// Waktu disimpan UTC (ISO). Tampil dalam WIB sesuai PRD ADR-7.
export const waktu = (iso: string) =>
  new Date(iso)
    .toLocaleString("id-ID", {
      timeZone: "Asia/Jakarta",
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    })
    .replace(/(\d{2})\.(\d{2})/, "$1:$2") + " WIB";
