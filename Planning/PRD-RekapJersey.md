# PRD — RekapJersey

| | |
|---|---|
| **Produk** | RekapJersey — aplikasi desktop pencatatan pemesanan jersey |
| **Versi dokumen** | 1.1 (Draft) |
| **Tanggal** | 22 November 2026 |
| **Platform** | Desktop (Windows & macOS), offline-first |
| **Tech stack** | Next.js + Tailwind CSS (frontend), Go (backend), SQLite (database) |
| **Pedoman desain** | Apple HIG via [`dickwu/apple-design-skill`](https://github.com/dickwu/apple-design-skill) |

---

## 1. Ringkasan

RekapJersey adalah aplikasi desktop untuk mencatat, melacak, dan merekap pemesanan jersey (termasuk custom: nama punggung, nomor, ukuran). Semua data tersimpan lokal di SQLite sehingga aplikasi cepat, bisa dipakai tanpa internet, dan datanya sepenuhnya dimiliki pengguna.

Fitur inti MVP:

1. **Dashboard** — ringkasan omzet, piutang, status pesanan, dan pesanan yang mendekati/lewat tenggat.
2. **CRUD pemesanan** — buat, lihat, ubah, hapus (soft delete), cari, dan filter pesanan beserta item jersey-nya.
3. **Riwayat transaksi** — setiap perubahan (pesanan dibuat, status berubah, pembayaran masuk, data diubah) tercatat dengan tanggal dan jam, tidak bisa diubah (append-only).

## 2. Latar belakang & masalah

Pencatatan pesanan jersey umumnya dilakukan lewat chat, buku tulis, atau spreadsheet. Masalah yang muncul:

- Sulit tahu pesanan mana yang belum lunas dan berapa total piutang.
- Tenggat produksi terlewat karena tidak ada pengingat visual.
- Tidak ada jejak siapa-berubah-apa-kapan, sehingga sengketa dengan pelanggan sulit diselesaikan.
- Data tersebar dan rawan hilang; spreadsheet sulit dipakai untuk rekap per ukuran/model.

## 3. Tujuan, non-tujuan, dan metrik

### 3.1 Tujuan
- Mencatat satu pesanan lengkap (pelanggan + banyak item jersey + pembayaran) dalam **< 60 detik**.
- Menjawab "berapa piutang saya sekarang?" dan "pesanan apa yang harus selesai minggu ini?" dalam **1 layar** tanpa klik tambahan.
- Setiap perubahan data punya jejak riwayat yang dapat ditelusuri.
- Data aman: tidak hilang karena crash, dan mudah di-backup.

### 3.2 Non-tujuan (MVP)
- Multi-user, login, dan role/permission.
- Sinkronisasi cloud atau akses via browser/mobile.
- Integrasi pembayaran, WhatsApp API, atau marketplace.
- Manajemen stok jersey jadi (tidak direncanakan). Stok bahan/kain dan katalog produk lengkap ditunda ke Fase 2.

### 3.3 Metrik keberhasilan
| Metrik | Target |
|---|---|
| Waktu input satu pesanan (3 item) | < 60 detik |
| Cold start aplikasi | < 2 detik |
| Waktu muat daftar pesanan (10.000 baris, terpaginasi) | < 150 ms |
| Kehilangan data akibat crash | 0 (transaksi atomik, WAL) |
| Crash-free sessions | ≥ 99% |

## 4. Persona & user stories

**Persona utama — Pemilik/Admin konveksi atau penjual jersey (single user).** Mengelola 20–300 pesanan per bulan, input di laptop, tidak ingin ribet server.

User stories:

- Sebagai admin, saya ingin menambah pesanan dengan beberapa item jersey agar satu pelanggan bisa memesan satu tim sekaligus.
- Sebagai admin, saya ingin mencatat DP dan pelunasan terpisah agar tahu sisa tagihan.
- Sebagai admin, saya ingin mengubah status (Baru → Diproses → Siap Diambil → Selesai) agar progres produksi jelas.
- Sebagai admin, saya ingin melihat riwayat per pesanan dan riwayat global agar bisa menelusuri kejadian dan tanggalnya.
- Sebagai admin, saya ingin dashboard yang menyorot pesanan terlambat dan total piutang agar bisa menindaklanjuti.
- Sebagai admin, saya ingin backup dan ekspor CSV agar data aman dan bisa diolah di tempat lain.

## 5. Scope

| Fase | Isi |
|---|---|
| **MVP (v1.0)** | Dashboard, CRUD pesanan + item, pembayaran (DP/pelunasan), riwayat transaksi, daftar pelanggan sederhana, pencarian/filter, backup & ekspor CSV, cetak/ekspor PDF nota & rekap, dark/light mode |
| **v1.1** | Impor CSV, PIN aplikasi, pengaturan tenggat default |
| **Fase 2** | Katalog model jersey, rekap produksi per ukuran, pengingat tenggat (notifikasi sistem), auto-update aplikasi |
| **Di luar rencana** | Multi-user, cloud sync, mobile |

## 6. Kebutuhan fungsional

Prioritas: **P0** wajib MVP, **P1** sebaiknya MVP, **P2** setelahnya.

### 6.1 Pemesanan (CRUD)

| ID | Kebutuhan | Prioritas | Acceptance criteria |
|---|---|---|---|
| FR-01 | Membuat pesanan | P0 | Form berisi pelanggan, tanggal pesan (default hari ini), tenggat, alamat kirim (opsional, teks bebas), catatan, dan ≥ 1 item. Kode pesanan otomatis `JRS-YYYYMM-0001`. Total dihitung otomatis. Gagal validasi → pesan error per kolom, tidak ada data tersimpan. |
| FR-02 | Item jersey per pesanan | P0 | Tiap item: model/tim, ukuran (S–3XL, anak), nama punggung (opsional), nomor (opsional), bahan (opsional, teks bebas), jenis sablon (opsional, teks bebas), qty ≥ 1, harga satuan ≥ 0, catatan. Bisa tambah/hapus/duplikat baris item. |
| FR-03 | Daftar pesanan | P0 | Tabel terpaginasi, urut default tanggal pesan terbaru. Kolom: kode, pelanggan, tanggal, tenggat, total, status, status bayar. |
| FR-04 | Cari & filter | P0 | Cari berdasarkan kode/nama pelanggan/telepon. Filter status, status bayar, rentang tanggal, "terlambat". Hasil berubah ≤ 200 ms setelah mengetik (debounce). |
| FR-05 | Detail pesanan | P0 | Menampilkan data pesanan, item, pembayaran, dan timeline riwayat pesanan tersebut. |
| FR-06 | Ubah pesanan | P0 | Semua kolom bisa diubah selama status belum Selesai/Batal. Perubahan tercatat di riwayat (kolom, nilai lama → baru). |
| FR-07 | Ubah status | P0 | Hanya transisi yang valid (lihat 7.8). Tanggal dan jam perubahan tercatat. |
| FR-08 | Hapus pesanan | P0 | Soft delete dengan konfirmasi. Ada aksi "Batalkan" (undo) beberapa detik dan halaman Sampah untuk memulihkan. Tercatat di riwayat. |
| FR-09 | Duplikat pesanan | P2 | Membuat pesanan baru dari pesanan lama (item tersalin, tanggal baru). |

### 6.2 Pembayaran

| ID | Kebutuhan | Prioritas | Acceptance criteria |
|---|---|---|---|
| FR-10 | Catat pembayaran | P0 | Jumlah > 0, metode (Tunai/Transfer/Lainnya), tanggal, catatan. Tidak boleh melebihi sisa tagihan (peringatan, bukan blokir keras bila admin konfirmasi kelebihan bayar). |
| FR-11 | Status bayar otomatis | P0 | `Belum Bayar` (0), `DP` (0 < dibayar < total), `Lunas` (≥ total). Dihitung dari data, bukan diinput manual. |
| FR-12 | Koreksi pembayaran | P1 | Pembayaran tidak dihapus; koreksi dilakukan dengan entri pembatalan (void) agar jejak utuh. |

### 6.3 Riwayat transaksi

| ID | Kebutuhan | Prioritas | Acceptance criteria |
|---|---|---|---|
| FR-13 | Riwayat per pesanan | P0 | Timeline kronologis: dibuat, diubah, status berubah, pembayaran, dihapus/dipulihkan — masing-masing dengan tanggal & jam (zona Asia/Jakarta). |
| FR-14 | Riwayat global | P0 | Halaman "Riwayat" menampilkan seluruh kejadian lintas pesanan, bisa difilter tipe kejadian dan rentang tanggal, klik menuju pesanan terkait. |
| FR-15 | Append-only | P0 | Tidak ada fitur UI/API untuk mengubah atau menghapus entri riwayat. |

### 6.4 Dashboard

| ID | Kebutuhan | Prioritas | Acceptance criteria |
|---|---|---|---|
| FR-16 | Kartu KPI | P0 | Jumlah pesanan (periode), omzet (total pesanan non-batal), uang masuk (pembayaran periode), piutang (total − dibayar, seluruh pesanan aktif). |
| FR-17 | Distribusi status | P0 | Grafik/ringkasan jumlah pesanan per status. |
| FR-18 | Tren | P0 | Grafik pesanan & omzet harian (30 hari) atau bulanan (12 bulan). |
| FR-19 | Perlu perhatian | P0 | Daftar pesanan terlambat dan jatuh tempo ≤ 7 hari, urut paling mendesak. |
| FR-20 | Aktivitas terbaru | P1 | 10 kejadian riwayat terakhir. |
| FR-21 | Top model & ukuran | P1 | Peringkat model jersey dan sebaran ukuran pada periode terpilih. |
| FR-22 | Filter periode | P0 | Bulan ini, bulan lalu, 3 bulan, tahun ini, kustom. |

### 6.5 Pelanggan, data, dan pengaturan

| ID | Kebutuhan | Prioritas | Acceptance criteria |
|---|---|---|---|
| FR-23 | Pelanggan | P1 | Autocomplete pelanggan di form pesanan; buat pelanggan baru inline; halaman daftar pelanggan dengan total pesanan dan piutang. |
| FR-24 | Backup | P0 | Tombol "Backup sekarang" menyalin database konsisten (`VACUUM INTO`) ke lokasi pilihan; backup otomatis harian (simpan 14 terakhir) di folder data aplikasi. |
| FR-25 | Restore | P1 | Pilih file backup → validasi (integrity check, versi skema) → ganti database setelah konfirmasi; database lama disimpan sebagai cadangan. |
| FR-26 | Ekspor CSV | P0 | Ekspor pesanan (beserta item) dan pembayaran untuk rentang tanggal terpilih. |
| FR-27 | Tema | P1 | Ikut tema sistem, bisa dipaksa terang/gelap. |
| FR-28 | Cetak PDF nota & rekap | P0 | Nota per pesanan (pelanggan, alamat kirim, item dengan bahan & sablon, total, pembayaran) dan rekap periode dapat dicetak atau disimpan sebagai PDF. Dibuat di Go, tanpa layanan eksternal. |

## 7. Desain sistem

### 7.1 Batasan & asumsi yang membentuk desain

1. **Desktop & offline-first**: tidak ada server yang harus di-host pengguna.
2. **Single user, single machine**: konkurensi rendah; satu penulis ke SQLite sudah cukup.
3. **Stack ditentukan**: Next.js + Tailwind (UI), Go (logika & akses data), SQLite (penyimpanan).
4. **Data uang rupiah** → disimpan sebagai integer (tanpa pecahan), hindari float.
5. **Data bernilai bisnis** → butuh jejak audit dan backup yang andal.

### 7.2 Opsi cangkang desktop (shell)

Next.js adalah framework web, jadi perlu cangkang yang membungkusnya menjadi aplikasi desktop dan menghubungkannya ke Go.

| Opsi | Cara kerja | Kelebihan | Kekurangan |
|---|---|---|---|
| **A. Wails v2** | Go + WebView sistem; frontend memanggil fungsi Go langsung (binding) | Satu bahasa backend, satu binary kecil, **tidak membuka port jaringan**, tidak perlu mengelola proses terpisah, binding TypeScript otomatis | Frontend harus static export (tanpa SSR/API route Next); ekosistem lebih kecil dari Electron; perbedaan engine WebView antar OS (WebView2 vs WebKit) |
| B. Tauri + Go sidecar | Shell Rust, Go jalan sebagai proses terpisah di localhost HTTP | UI ringan, ekosistem plugin Tauri | Tiga bahasa (Rust, Go, TS), harus mengelola siklus hidup sidecar, port & token lokal, packaging lebih rumit |
| C. Electron + Go sidecar | Chromium bawaan + Go sebagai sidecar | Rendering konsisten, ekosistem besar | Ukuran besar (±100 MB+), memori boros, tetap perlu sidecar & port lokal |

### 7.3 Keputusan arsitektur (ADR)

| # | Keputusan | Alasan | Konsekuensi |
|---|---|---|---|
| ADR-1 | **Wails v2** sebagai shell | Paling sedikit komponen bergerak untuk kombinasi Go + web UI; tidak ada port terbuka sehingga permukaan serangan lokal minimal | Next.js dipakai dalam mode `output: 'export'`; verifikasi versi Wails stabil terbaru saat memulai proyek |
| ADR-2 | **Service layer Go tidak bergantung pada transport** | Logika bisnis ada di `service`; Wails binding hanyalah adapter tipis. Jika kelak pindah ke Tauri/Electron, cukup tambah adapter HTTP | Sedikit lapisan tambahan di awal |
| ADR-3 | Next.js **App Router + static export**, komponen klien, data via TanStack Query | Tidak ada server Node saat runtime; cache & invalidasi mudah | Tidak memakai Server Components untuk data, API Routes, atau `next/image` optimizer (`images.unoptimized: true`); rute dinamis memakai query param (mis. `/orders/view?id=12`) |
| ADR-4 | **SQLite via `modernc.org/sqlite`** (pure Go) | Tanpa CGO → build lintas OS dan CI jauh lebih mudah | Sedikit lebih lambat dari driver CGO; untuk skala ini tidak terasa |
| ADR-5 | **`sqlc` + migrasi `goose`** (embedded) | Query SQL tertulis eksplisit tapi type-safe; migrasi ikut ter-embed di binary dan dijalankan otomatis saat start | Perlu langkah generate di build |
| ADR-6 | **Riwayat sebagai tabel append-only (`order_events`)**, ditulis dalam transaksi yang sama dengan perubahan data | Menjamin riwayat dan data selalu konsisten; sederhana dibanding event sourcing penuh | State saat ini tetap di tabel biasa, riwayat bersifat catatan audit |
| ADR-7 | **Uang = integer rupiah; waktu = UTC di DB, tampil Asia/Jakarta** | Hindari galat pembulatan dan masalah zona waktu | Konversi di lapisan presentasi |
| ADR-8 | **Soft delete** (`deleted_at`) | Aman dari salah hapus; mendukung undo & sampah | Semua query default menyaring `deleted_at IS NULL` |
| ADR-9 | **Tanpa autentikasi di MVP**; PIN opsional di v1.1 | Single user di mesin sendiri; keamanan fisik perangkat adalah batasnya | Dokumentasikan; pertimbangkan enkripsi at-rest bila ada data sensitif |

### 7.4 Arsitektur tingkat tinggi

```mermaid
flowchart LR
  subgraph Desktop["RekapJersey (satu proses, Wails)"]
    direction LR
    subgraph UI["WebView — Next.js (static) + Tailwind"]
      Pages["Pages & Components"] --> RQ["TanStack Query"]
      RQ --> API["lib/api (adapter)"]
    end
    subgraph Go["Go runtime"]
      Bind["Wails bindings (adapter tipis)"] --> Svc["Service layer (aturan bisnis)"]
      Svc --> Repo["Repository (sqlc)"]
      Svc --> Ev["Event/Audit writer"]
    end
    API -- "bridge Wails (tanpa HTTP)" --> Bind
    Repo --> DB[("SQLite (WAL)")]
    Ev --> DB
  end
  DB --- File["rekapjersey.db di folder data aplikasi"]
  Svc --> Backup["Backup / Export CSV"]
```

Prinsip lapisan:

- **UI**: hanya presentasi dan validasi cepat (Zod). Tidak ada aturan bisnis penting di sini.
- **Binding**: menerjemahkan panggilan UI ↔ service, memetakan error ke format standar.
- **Service**: satu-satunya tempat aturan bisnis (transisi status, hitung total, validasi pembayaran, penulisan riwayat). Menerima `context.Context`, mengelola transaksi.
- **Repository**: kode hasil `sqlc`; tidak berisi logika bisnis.
- **Adapter API di frontend** (`lib/api`): satu antarmuka TypeScript dengan dua implementasi — Wails (produksi) dan mock/in-memory (untuk `next dev` di browser dan pengujian UI).

### 7.5 Struktur proyek

```
rekapjersey/
├─ main.go                    # entry Wails
├─ wails.json
├─ internal/
│  ├─ app/                    # binding Wails (adapter tipis)
│  ├─ domain/                 # entitas, enum status, error domain
│  ├─ service/                # order, payment, dashboard, history, customer, backup
│  ├─ repository/             # hasil sqlc + helper transaksi
│  ├─ db/
│  │  ├─ migrations/*.sql     # goose, di-embed
│  │  ├─ queries/*.sql        # sumber sqlc
│  │  └─ open.go              # pragma, koneksi, migrasi saat start
│  ├─ money/                  # util rupiah
│  ├─ report/                 # nota & rekap PDF
│  └─ platform/               # lokasi folder data, logging (slog)
├─ frontend/                  # Next.js
│  ├─ app/                    # dashboard, orders, history, customers, settings
│  ├─ components/             # ui/ (primitif bergaya Apple), feature/
│  ├─ lib/api/                # interface + adapter wails + adapter mock
│  ├─ lib/format/             # rupiah, tanggal (locale id-ID)
│  ├─ styles/tokens.css       # design tokens
│  └─ next.config.mjs         # output: 'export'
└─ docs/                      # PRD, ADR
```

### 7.6 Model data

```mermaid
erDiagram
  CUSTOMERS ||--o{ ORDERS : places
  ORDERS ||--|{ ORDER_ITEMS : contains
  ORDERS ||--o{ PAYMENTS : receives
  ORDERS ||--o{ ORDER_EVENTS : logs

  CUSTOMERS {
    int id PK
    text name
    text phone
    text address
    text notes
    text created_at
    text updated_at
    text deleted_at
  }
  ORDERS {
    int id PK
    text order_code UK
    int customer_id FK
    text order_date
    text due_date
    text status
    int total
    int paid_amount
    text notes
    text shipping_address
    text created_at
    text updated_at
    text deleted_at
  }
  ORDER_ITEMS {
    int id PK
    int order_id FK
    text model_name
    text size
    text player_name
    text player_number
    text material
    text print_type
    int qty
    int unit_price
    int line_total
    text notes
  }
  PAYMENTS {
    int id PK
    int order_id FK
    int amount
    text method
    text paid_at
    text note
    text voided_at
  }
  ORDER_EVENTS {
    int id PK
    int order_id FK
    text event_type
    text from_status
    text to_status
    text payload_json
    text created_at
  }
```

Skema inti (SQLite):

```sql
PRAGMA foreign_keys = ON;

CREATE TABLE customers (
  id          INTEGER PRIMARY KEY,
  name        TEXT NOT NULL,
  phone       TEXT,
  address     TEXT,
  notes       TEXT,
  created_at  TEXT NOT NULL,           -- UTC, RFC3339
  updated_at  TEXT NOT NULL,
  deleted_at  TEXT
);

CREATE TABLE orders (
  id           INTEGER PRIMARY KEY,
  order_code   TEXT NOT NULL UNIQUE,    -- JRS-202611-0001
  customer_id  INTEGER NOT NULL REFERENCES customers(id),
  order_date   TEXT NOT NULL,           -- tanggal lokal YYYY-MM-DD
  due_date     TEXT,
  status       TEXT NOT NULL CHECK (status IN ('BARU','DIPROSES','SIAP_DIAMBIL','SELESAI','BATAL')),
  total        INTEGER NOT NULL CHECK (total >= 0),   -- rupiah, = Σ order_items.line_total
  paid_amount  INTEGER NOT NULL DEFAULT 0 CHECK (paid_amount >= 0),  -- denormalisasi dari payments
  shipping_address TEXT,
  notes        TEXT,
  created_at   TEXT NOT NULL,
  updated_at   TEXT NOT NULL,
  deleted_at   TEXT
);

CREATE TABLE order_items (
  id            INTEGER PRIMARY KEY,
  order_id      INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  model_name    TEXT NOT NULL,
  size          TEXT NOT NULL,
  player_name   TEXT,
  player_number TEXT,
  material      TEXT,
  print_type    TEXT,
  qty           INTEGER NOT NULL CHECK (qty >= 1),
  unit_price    INTEGER NOT NULL CHECK (unit_price >= 0),
  line_total    INTEGER NOT NULL CHECK (line_total >= 0),
  notes         TEXT
);

CREATE TABLE payments (
  id         INTEGER PRIMARY KEY,
  order_id   INTEGER NOT NULL REFERENCES orders(id),
  amount     INTEGER NOT NULL CHECK (amount > 0),
  method     TEXT NOT NULL CHECK (method IN ('TUNAI','TRANSFER','LAINNYA')),
  paid_at    TEXT NOT NULL,
  note       TEXT,
  voided_at  TEXT
);

CREATE TABLE order_events (            -- append-only
  id           INTEGER PRIMARY KEY,
  order_id     INTEGER NOT NULL REFERENCES orders(id),
  event_type   TEXT NOT NULL,          -- ORDER_CREATED, ORDER_UPDATED, STATUS_CHANGED,
                                       -- PAYMENT_ADDED, PAYMENT_VOIDED, ORDER_DELETED, ORDER_RESTORED
  from_status  TEXT,
  to_status    TEXT,
  payload_json TEXT,                   -- ringkasan perubahan (kolom: lama → baru)
  created_at   TEXT NOT NULL
);

CREATE TABLE order_sequences (period TEXT PRIMARY KEY, last_seq INTEGER NOT NULL);  -- 'YYYYMM'

CREATE INDEX idx_orders_status_date ON orders(status, order_date);
CREATE INDEX idx_orders_due        ON orders(due_date) WHERE deleted_at IS NULL;
CREATE INDEX idx_orders_customer   ON orders(customer_id);
CREATE INDEX idx_items_order       ON order_items(order_id);
CREATE INDEX idx_payments_order    ON payments(order_id);
CREATE INDEX idx_events_order_time ON order_events(order_id, created_at);
CREATE INDEX idx_events_time       ON order_events(created_at);

-- Riwayat tidak boleh diubah/dihapus (jaring pengaman di level DB)
CREATE TRIGGER trg_events_no_update BEFORE UPDATE ON order_events
BEGIN SELECT RAISE(ABORT, 'order_events is append-only'); END;
CREATE TRIGGER trg_events_no_delete BEFORE DELETE ON order_events
BEGIN SELECT RAISE(ABORT, 'order_events is append-only'); END;
```

Konfigurasi koneksi SQLite saat start:

```
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;
PRAGMA busy_timeout = 5000;
PRAGMA synchronous = NORMAL;   -- aman dengan WAL, lebih cepat
```

- Satu koneksi tulis (`SetMaxOpenConns(1)` untuk jalur tulis) dan koneksi baca terpisah.
- Lokasi file: `os.UserConfigDir()/RekapJersey/rekapjersey.db`.
- Versi skema dicatat oleh `goose`; aplikasi menolak membuka database dengan versi lebih baru dari yang dikenalnya.

### 7.7 Kontrak API (service yang diekspos lewat binding)

Semua fungsi mengembalikan hasil atau error standar (7.9). Jam dan tanggal dikirim sebagai string ISO; format tampilan ditangani frontend.

| Service | Method | Keterangan |
|---|---|---|
| **OrderService** | `List(filter, page) → Page<OrderRow>` | filter: query, status[], paymentStatus[], dateFrom/To, overdueOnly |
| | `Get(id) → OrderDetail` | pesanan + item + pembayaran + riwayat |
| | `Create(input) → OrderDetail` | transaksi: sequence, order, items, event |
| | `Update(id, input) → OrderDetail` | ganti item secara menyeluruh, tulis diff ke event |
| | `ChangeStatus(id, to) → OrderDetail` | validasi transisi |
| | `Delete(id)` / `Restore(id)` | soft delete / pulihkan |
| **PaymentService** | `Add(orderId, input) → OrderDetail` | update `paid_amount` dalam transaksi yang sama |
| | `Void(paymentId, reason) → OrderDetail` | menandai batal, bukan menghapus |
| **HistoryService** | `List(filter, page) → Page<EventRow>` | filter: eventType[], dateFrom/To, orderId |
| **DashboardService** | `Summary(range) → DashboardSummary` | KPI, distribusi status, tren, perlu perhatian, aktivitas, top model/ukuran |
| **CustomerService** | `Search(q)`, `List`, `Create`, `Update`, `Delete` | autocomplete & halaman pelanggan |
| **DataService** | `BackupNow(path)`, `Restore(path)`, `ExportCSV(range, path)`, `ExportPDF(orderId \| range, path)`, `AppInfo()` | operasi berkas dilakukan di Go, UI hanya memicu dialog pilih berkas |

### 7.8 Aturan bisnis

**Alur status**

```mermaid
stateDiagram-v2
  [*] --> BARU
  BARU --> DIPROSES
  DIPROSES --> SIAP_DIAMBIL
  SIAP_DIAMBIL --> SELESAI
  BARU --> BATAL
  DIPROSES --> BATAL
  SIAP_DIAMBIL --> BATAL
  DIPROSES --> BARU: koreksi mundur
  SIAP_DIAMBIL --> DIPROSES: koreksi mundur
  SELESAI --> [*]
  BATAL --> [*]
```

- `SELESAI` dan `BATAL` bersifat final; pesanan final tidak bisa diedit (hanya dilihat). Pengecualian: pembayaran pelunasan masih boleh dicatat untuk pesanan `SELESAI` yang belum lunas.
- Pesanan `BATAL` dikeluarkan dari omzet dan piutang.

**Perhitungan**

- `line_total = qty × unit_price`; `total = Σ line_total`. Tidak ada diskon di MVP.
- `paid_amount = Σ payments.amount` yang `voided_at IS NULL`.
- Status bayar: `paid_amount = 0 → BELUM_BAYAR`, `0 < paid_amount < total → DP`, `paid_amount ≥ total → LUNAS`.
- Piutang = `total − paid_amount` untuk pesanan aktif (bukan `BATAL`, tidak terhapus), minimal 0.
- Terlambat = `due_date < hari ini (WIB)` dan status bukan `SELESAI`/`BATAL`.

**Integritas**

- Setiap operasi tulis dibungkus **satu transaksi** yang mencakup perubahan data, update `paid_amount`, dan penulisan `order_events`. Jika salah satu gagal, semua dibatalkan.
- Kode pesanan dibuat di dalam transaksi menggunakan `order_sequences` agar tidak ada nomor ganda.

### 7.9 Penanganan error

Error dari Go ke UI memakai bentuk seragam:

```json
{ "code": "VALIDATION_ERROR", "message": "Data tidak valid", "fields": { "items[0].qty": "Minimal 1" } }
```

Kode utama: `VALIDATION_ERROR`, `NOT_FOUND`, `INVALID_TRANSITION`, `OVERPAYMENT`, `DB_LOCKED`, `MIGRATION_FAILED`, `INTERNAL`. Pesan ke pengguna berbahasa Indonesia dan actionable; detail teknis hanya masuk ke log.

### 7.10 Keamanan & privasi

- Tidak ada port jaringan yang dibuka (komunikasi via bridge Wails).
- Query selalu parametris (sqlc) — tidak ada konkatenasi SQL.
- CSP ketat pada WebView; tidak memuat skrip/font dari CDN (semua aset lokal, termasuk font).
- Data pelanggan (nama, telepon, alamat) tersimpan lokal; backup sebaiknya disimpan di lokasi tepercaya. Enkripsi at-rest dan PIN dipertimbangkan di v1.1.
- Log tidak berisi data pribadi pelanggan.

### 7.11 Observabilitas & operasional

- Logging terstruktur dengan `log/slog` ke berkas berotasi di folder data aplikasi.
- Halaman Pengaturan → "Tentang" menampilkan versi aplikasi, versi skema, lokasi database, ukuran database, dan tombol "Buka folder log".
- Backup otomatis harian (14 terakhir) dan integrity check (`PRAGMA integrity_check`) saat start jika shutdown sebelumnya tidak bersih.

## 8. Desain UX/UI (Apple HIG)

Pedoman desain mengikuti **Apple Human Interface Guidelines** melalui skill [`dickwu/apple-design-skill`](https://github.com/dickwu/apple-design-skill) — sebuah reviewer desain yang berbasis HIG dan menerjemahkan prinsipnya untuk framework non-native seperti Tauri/Electron (berlaku juga untuk aplikasi berbasis WebView seperti Wails).

**Cara memakai skill selama pengembangan**

```bash
npx skills add dickwu/apple-design-skill            # pasang di proyek
# lalu minta agent: "Review layar Orders ini terhadap Apple HIG" atau jalankan /apple-design
```

Wajibkan review HIG sebagai bagian dari Definition of Done tiap layar (lihat 10).

### 8.1 Struktur navigasi
- **Window utama dengan sidebar kiri** (pola source list): Dashboard, Pesanan, Riwayat, Pelanggan, Sampah, Pengaturan.
- **Toolbar** di atas konten: judul layar, pencarian, aksi utama (mis. "Pesanan Baru").
- Pola **master–detail** pada Pesanan: daftar di tengah, detail di panel kanan (atau halaman penuh pada jendela sempit).
- **Sheet modal** untuk form buat/ubah pesanan dan pencatatan pembayaran (bukan halaman terpisah) agar konteks tidak hilang.
- **Menu bar aplikasi** memuat semua perintah penting (Berkas, Edit, Tampilan, Jendela, Bantuan) — setiap aksi bisa dijangkau lewat menu, sesuai praktik desktop.

### 8.2 Layar MVP

| Layar | Isi utama |
|---|---|
| Dashboard | Kartu KPI, grafik tren, distribusi status, daftar "Perlu perhatian", aktivitas terbaru |
| Pesanan | Tabel + filter ber-chip + segmented control status; panel detail |
| Form Pesanan (sheet) | Pelanggan (autocomplete), tanggal, tenggat, alamat kirim, tabel item yang bisa diedit inline (model, ukuran, nama, nomor, bahan, sablon, qty, harga), ringkasan total |
| Detail Pesanan | Info, item, pembayaran, aksi status, timeline riwayat |
| Riwayat | Daftar kejadian global dengan filter tipe & tanggal |
| Pelanggan | Daftar + total pesanan/piutang |
| Pengaturan | Tema, backup/restore, ekspor, tentang |

### 8.3 Design tokens & gaya

- **Tipografi**: font sistem (`-apple-system`, `BlinkMacSystemFont`, `"SF Pro Text"`, `"Segoe UI"`, `system-ui`); skala tipe konsisten (Title, Headline, Body, Callout, Caption); angka uang memakai `font-variant-numeric: tabular-nums`.
- **Warna semantik** sebagai CSS variables (terang & gelap), bukan hex acak: latar, permukaan, pemisah, teks primer/sekunder/tersier, aksen. Warna status: Baru (biru), Diproses (oranye), Siap Diambil (hijau muda/teal), Selesai (hijau), Batal (abu/merah). Status tidak boleh hanya dibedakan lewat warna — selalu disertai label teks.
- **Tata letak**: grid 8 pt, radius sudut konsisten (kontrol ±8, kartu/sheet ±12), bayangan halus, pemisah 1 px tipis.
- **Material**: sidebar semi-transparan (`backdrop-filter`) dengan fallback solid bila tidak didukung WebView.
- **Gerak**: transisi singkat (150–250 ms) dengan easing halus; hormati `prefers-reduced-motion`.
- **Kontrol**: tombol primer hanya satu per konteks; aksi destruktif memakai gaya destruktif + konfirmasi; gunakan segmented control, toggle, dan popup menu yang akrab bagi pengguna Apple.
- **Ikon**: set ikon garis yang konsisten (mis. Lucide) dengan ukuran & ketebalan seragam.
- **Implementasi Tailwind**: token dipetakan ke `theme.extend` (warna, radius, font, spacing) sehingga komponen hanya memakai kelas semantik. Primitif aksesibel (dialog, menu, popover, tabs) memakai Radix UI yang di-style ulang.

### 8.4 Interaksi & aksesibilitas
- Pintasan: `Ctrl/⌘+N` pesanan baru, `Ctrl/⌘+F` cari, `Ctrl/⌘+,` pengaturan, `Esc` tutup sheet, `Enter` simpan, panah atas/bawah menavigasi daftar.
- Semua fungsi bisa dioperasikan dengan keyboard; urutan fokus logis; fokus terlihat jelas.
- Kontras teks memenuhi WCAG AA; target klik nyaman (±32 px atau lebih).
- Umpan balik: toast non-blocking untuk sukses, error inline di kolom form, snackbar "Batalkan" setelah hapus.
- Keadaan kosong (empty state) yang informatif dengan ajakan aksi; skeleton saat memuat.
- Bahasa UI: Indonesia; format `Rp 1.250.000` dan tanggal `22 Nov 2026, 20:23 WIB`.

## 9. Kebutuhan non-fungsional

| Area | Persyaratan |
|---|---|
| Performa | Cold start < 2 dtk; muat daftar (10k baris, halaman 50) < 150 ms; dashboard < 300 ms pada 50k pesanan (agregasi SQL + indeks) |
| Keandalan | Transaksi atomik; WAL; backup otomatis; integrity check; tidak ada kehilangan data saat proses dihentikan paksa |
| Kapasitas | Nyaman hingga ≥ 100k pesanan dan ukuran DB ratusan MB |
| Portabilitas | Windows 10/11 (WebView2) dan macOS (versi didukung Apple saat rilis) |
| Ukuran | Installer idealnya < 30 MB |
| Aksesibilitas | WCAG AA, navigasi keyboard penuh |
| Lokalisasi | id-ID, zona Asia/Jakarta; struktur siap untuk i18n |
| Pemeliharaan | Migrasi skema maju-saja (forward-only) dan otomatis; versi skema dicek saat start |
| Privasi | Data tetap lokal; tanpa telemetri secara default |

## 10. Strategi pengujian & Definition of Done

| Level | Alat | Cakupan |
|---|---|---|
| Unit (Go) | `testing`, table-driven | Hitung total, status bayar, transisi status, generator kode, util uang |
| Integrasi (Go) | SQLite in-memory/berkas sementara + migrasi sungguhan | Service end-to-end: buat pesanan, bayar, ubah status, riwayat, atomisitas saat error, trigger append-only |
| Unit/komponen (UI) | Vitest + Testing Library | Form pesanan, tabel item, format uang/tanggal, filter |
| E2E | Playwright pada `next dev` dengan adapter mock; smoke test pada build Wails | Alur utama: buat pesanan → bayar DP → ubah status → lihat riwayat → dashboard |
| Performa | Benchmark Go + seed 100k pesanan | Target pada bagian 9 |
| Review desain | `apple-design-skill` + checklist 8.4 | Tiap layar sebelum dianggap selesai |

**Definition of Done** sebuah fitur: acceptance criteria terpenuhi, tes lulus, review HIG dilakukan, aksesibilitas keyboard dicek, mode terang & gelap diperiksa, migrasi (bila ada) diuji dari versi sebelumnya.

## 11. Build, rilis, dan CI

- **CI** (GitHub Actions): lint (`golangci-lint`, ESLint, `tsc`), tes Go & UI, `sqlc generate` diverifikasi bersih, build matriks Windows + macOS.
- **Packaging**: Windows — installer NSIS (via Wails); macOS — `.app` dalam `.dmg`.
- **Penandatanganan**: tanpa code signing, Windows SmartScreen dan macOS Gatekeeper akan memberi peringatan. Rencanakan sertifikat/Apple Developer ID sebelum distribusi luas; untuk pemakaian pribadi bisa ditunda.
- **Versi**: SemVer; versi aplikasi dan versi skema ditampilkan di "Tentang".
- **Pembaruan**: manual di MVP; auto-update dipertimbangkan di Fase 2.
- **Migrasi data**: sebelum menerapkan migrasi baru, aplikasi membuat backup otomatis database.

## 12. Roadmap (perkiraan untuk satu pengembang)

| Milestone | Isi | Estimasi |
|---|---|---|
| **M0 — Fondasi** | Inisialisasi Wails + Next export, tokens desain, shell window (sidebar/toolbar), koneksi SQLite + migrasi, CI dasar, adapter API + mock | 1 minggu |
| **M1 — Inti pesanan** | Skema, OrderService, CRUD + item, daftar/cari/filter, detail, soft delete & sampah | 2 minggu |
| **M2 — Pembayaran & riwayat** | PaymentService, status bayar, `order_events`, timeline per pesanan, halaman Riwayat | 1,5 minggu |
| **M3 — Dashboard** | Query agregasi, KPI, grafik, "Perlu perhatian", filter periode | 1 minggu |
| **M4 — Data & polish** | Pelanggan, backup/restore, ekspor CSV, cetak PDF nota & rekap, tema, review HIG menyeluruh, aksesibilitas, performa 100k | 2 minggu |
| **M5 — Rilis** | Packaging, uji di Windows & macOS, dokumentasi pengguna, rilis v1.0 | 1 minggu |

Total ≈ 8,5 minggu; perkiraan kasar dan perlu disesuaikan dengan ketersediaan waktu.

## 13. Risiko & mitigasi

| Risiko | Dampak | Mitigasi |
|---|---|---|
| Keterbatasan static export Next.js (tanpa SSR/API route) | Pola Next biasa tidak berlaku | Putuskan sejak awal (ADR-3); semua data lewat adapter API; rute dinamis via query param |
| Perbedaan rendering WebView antar OS | UI berbeda tipis di Windows vs macOS | Uji di kedua OS sejak M0; hindari fitur CSS yang baru/eksperimental; sediakan fallback `backdrop-filter` |
| Kematangan Wails (versi stabil vs pratinjau) | Perubahan API/bug | Pin versi stabil; isolasi di lapisan binding tipis (ADR-2) sehingga mudah pindah shell |
| Korupsi/hilang data | Kehilangan data bisnis | WAL + transaksi, backup otomatis, integrity check, restore teruji |
| Skema berubah di masa depan | Migrasi gagal | Migrasi forward-only teruji, backup otomatis sebelum migrasi |
| Cakupan melebar (stok, katalog) | Jadwal molor | Disiplin scope: fitur di luar MVP masuk backlog Fase 2 |
| Aplikasi tidak ditandatangani | Peringatan keamanan OS | Dokumentasikan cara membuka; rencanakan signing sebelum distribusi publik |

## 14. Asumsi & pertanyaan terbuka

**Asumsi yang dipakai dokumen ini** (mohon dikoreksi bila tidak sesuai):

1. Pengguna tunggal pada satu komputer; tidak perlu login.
2. "Inventaris pemesanan" berarti **pencatatan pesanan** (pre-order/custom), bukan stok barang siap jual. Tidak ada manajemen stok jersey jadi (dikonfirmasi user).
3. Target OS adalah Windows dan macOS.
4. Hanya satu mata uang (IDR) dan satu zona waktu (WIB).
5. Status pesanan: Baru → Diproses → Siap Diambil → Selesai (+ Batal).

**Keputusan yang sudah dikonfirmasi user**

1. Tidak ada stok jersey jadi. Aplikasi hanya mencatat pesanan yang masuk.
2. Satu user. Multi-user dan cloud ditunda; ADR-1, ADR-4, dan ADR-9 tetap berlaku.
3. Cetak/ekspor PDF nota & rekap masuk MVP v1.0 (FR-28).
4. Field tambahan: bahan dan jenis sablon per item; alamat kirim per pesanan. Semua opsional, teks bebas.
5. Tidak ada impor data lama (spreadsheet).
6. Tidak ada diskon di MVP. Total pesanan = jumlah line item.

**Pertanyaan terbuka:** tidak ada.

## 15. Glosarium

| Istilah | Arti |
|---|---|
| DP | Down payment; pembayaran awal sebagian dari total |
| Piutang | Total tagihan yang belum dibayar pelanggan |
| WAL | Write-Ahead Logging, mode jurnal SQLite yang aman & cepat |
| Soft delete | Penandaan data sebagai terhapus tanpa menghilangkannya dari database |
| Append-only | Data hanya boleh ditambah, tidak boleh diubah/dihapus |
| ADR | Architecture Decision Record, catatan keputusan arsitektur |
| HIG | Human Interface Guidelines milik Apple |
