# RekapJersey

Aplikasi desktop offline-first untuk mencatat, melacak, dan merekap pemesanan jersey — termasuk pesanan custom seperti nama punggung, nomor, ukuran, bahan, dan jenis sablon.

Semua data disimpan lokal di SQLite. Tidak perlu server, tidak perlu internet, dan data sepenuhnya milik pengguna.

## Fitur

- **Dashboard** — KPI omzet, uang masuk, piutang, jumlah pesanan, distribusi status, tren, dan daftar pesanan yang mendekati/melewati tenggat.
- **Pesanan** — buat, lihat, ubah, cari, filter, dan ubah status pesanan. Setiap pesanan mendukung banyak item jersey dengan qty dan harga satuan.
- **Pembayaran** — catat DP dan pelunasan; status bayar (Belum Bayar / DP / Lunas) dihitung otomatis. Koreksi dilakukan lewat void, bukan hapus.
- **Riwayat** — audit trail append-only untuk pembuatan, perubahan, perubahan status, pembayaran, dan penghapusan pesanan, lengkap dengan tanggal dan jam.
- **Pelanggan** — daftar pelanggan beserta total pesanan dan piutang.
- **Sampah** — soft delete dengan pemulihan pesanan.
- **Backup & ekspor** — backup database konsisten dan ekspor pesanan/pembayaran ke CSV.
- **Tema** — terang/gelap, mengikuti preferensi sistem.

## Tech stack

| Lapisan | Teknologi |
|---|---|
| Desktop shell | [Wails v2](https://wails.io) (WebView sistem, tanpa port jaringan) |
| Backend | Go |
| Database | SQLite (`modernc.org/sqlite`, pure Go) dengan WAL |
| Migrasi | [goose](https://github.com/pressly/goose) (embedded, dijalankan saat start) |
| Query | [sqlc](https://sqlc.dev) (SQL type-safe) |
| Frontend | Next.js (App Router, static export) + React + TypeScript |
| Styling | Tailwind CSS |
| Data fetching | TanStack Query |

## Struktur proyek

```
.
├── main.go                  # entry point Wails
├── wails.json
├── sqlc.yaml
├── internal/
│   ├── app/                 # binding Wails (adapter tipis)
│   ├── service/             # aturan bisnis: order, payment, pricing, report, lifecycle
│   ├── repository/          # kode hasil sqlc
│   └── db/
│       ├── migrations/      # migrasi goose
│       ├── queries/         # sumber query sqlc
│       ├── open.go          # koneksi, pragma, migrasi
│       └── backup.go        # backup database
├── frontend/
│   ├── app/                 # halaman: dashboard, orders, history, customers, settings, trash
│   ├── components/
│   └── lib/api/             # adapter Wails + mock untuk mode browser
├── Planning/                # PRD dan dokumen desain
└── build/                   # aset dan hasil build Wails
```

## Menjalankan

Prasyarat:

- Go 1.27+
- Node.js 20.9+
- Wails CLI: `go install github.com/wailsapp/wails/v2/cmd/wails@latest`
- Windows: WebView2 Runtime

Mode pengembangan (hot reload frontend + backend):

```bash
wails dev
```

Build aplikasi:

```bash
wails build
```

Binary tersedia di `build/bin/`.

Frontend saja di browser (memakai adapter mock, tanpa backend Go):

```bash
cd frontend
npm install
npm run dev
```

## Pengujian

```bash
go test ./...
```

## Lokasi data

Database berada di folder konfigurasi pengguna:

- Windows: `%AppData%\RekapJersey\rekapjersey.db`
- macOS: `~/Library/Application Support/RekapJersey/rekapjersey.db`

Gunakan menu **Pengaturan** untuk backup sebelum memindahkan atau menghapus data.

## Status

MVP dalam pengembangan aktif. Fitur di luar cakupan saat ini: multi-user, sinkronisasi cloud, akses mobile/browser, integrasi pembayaran, dan manajemen stok.

Dokumen kebutuhan lengkap ada di [`Planning/PRD-RekapJersey.md`](Planning/PRD-RekapJersey.md).