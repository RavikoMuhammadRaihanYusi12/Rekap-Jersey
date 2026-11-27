package service

import (
	"bytes"
	"context"
	"errors"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"rekapjersey/internal/db"
)

func TestReports(t *testing.T) {
	d, err := db.Open(filepath.Join(t.TempDir(), "t.db"))
	if err != nil {
		t.Fatal(err)
	}
	defer d.Close()
	s := New(d)
	ctx := context.Background()
	now := time.Date(2026, 11, 22, 14, 0, 0, 0, wib)

	create := func(customer, date string, qty, price int64) string {
		t.Helper()
		code, err := s.Create(ctx, OrderInput{
			Customer:  customer,
			OrderDate: date,
			Items:     []Item{{Model: "Jersey", Size: "L", Qty: qty, UnitPrice: price}},
		})
		if err != nil {
			t.Fatal(err)
		}
		return code
	}
	pay := func(code string, amount int64, date string) {
		t.Helper()
		if err := s.AddPayment(ctx, code, PaymentInput{Amount: amount, Method: "TRANSFER", PaidAt: date}, false); err != nil {
			t.Fatal(err)
		}
	}

	budi := create("Budi", "2026-10-08", 2, 60000)         // 120000, lunas 10 Okt
	garuda := create("Tim Garuda", "2026-11-05", 1, 50000) // 50000, DP 20000
	batal := create("Tim Garuda", "2026-11-10", 1, 90000)  // dibatalkan
	sari := create("Sari", "2026-11-20", 1, 30000)         // belum bayar

	pay(budi, 120000, "2026-10-10")
	pay(garuda, 20000, "2026-11-06")
	if err := s.ChangeStatus(ctx, batal, "BATAL"); err != nil {
		t.Fatal(err)
	}

	// KPI bulan ini: Sari masih aktif, pesanan batal tidak dihitung
	k, err := s.Dashboard(ctx, "bulan_ini", now)
	if err != nil || k != (KPI{OrderCount: 2, Revenue: 80000, CashIn: 20000, Receivable: 60000}) {
		t.Fatalf("bulan_ini: %+v, %v", k, err)
	}

	// hapus Sari: keluar dari KPI dan piutang
	if err := s.Delete(ctx, sari); err != nil {
		t.Fatal(err)
	}
	k, _ = s.Dashboard(ctx, "bulan_ini", now)
	if k != (KPI{OrderCount: 1, Revenue: 50000, CashIn: 20000, Receivable: 30000}) {
		t.Fatalf("bulan_ini setelah hapus: %+v", k)
	}
	k, _ = s.Dashboard(ctx, "bulan_lalu", now)
	if k != (KPI{OrderCount: 1, Revenue: 120000, CashIn: 120000, Receivable: 30000}) {
		t.Fatalf("bulan_lalu: %+v", k)
	}
	if _, err := s.Dashboard(ctx, "minggu_ini", now); !errors.Is(err, ErrInvalidPeriod) {
		t.Fatalf("periode tidak dikenal harus ditolak, dapat %v", err)
	}

	// riwayat: filter jenis, dan kejadian terakhir (hapus) ada paling atas
	rows, total, err := s.ListEvents(ctx, "PAYMENT_ADDED", 1)
	if err != nil || total != 2 || len(rows) != 2 {
		t.Fatalf("filter pembayaran: total %d, rows %d, err %v", total, len(rows), err)
	}
	rows, _, err = s.ListEvents(ctx, "", 1)
	if err != nil || rows[0].EventType != "ORDER_DELETED" {
		t.Fatalf("urutan riwayat: %+v, %v", rows, err)
	}

	// pelanggan: Sari hilang; Tim Garuda satu pesanan aktif dengan piutang 30000
	cs, err := s.ListCustomers(ctx)
	if err != nil || len(cs) != 2 || cs[0].Name != "Budi" || cs[1].Name != "Tim Garuda" ||
		cs[1].OrderCount != 1 || cs[1].Receivable != 30000 {
		t.Fatalf("pelanggan: %+v, %v", cs, err)
	}

	// CSV: item pesanan aktif dan batal bulan ini (PRD 7.8: batal hanya keluar dari omzet dan piutang),
	// pesanan terhapus tidak ikut; BOM dan CRLF
	var buf bytes.Buffer
	n, err := s.ExportCSV(ctx, "bulan_ini", now, &buf)
	if err != nil || n != 2 {
		t.Fatalf("ekspor: n %d, err %v", n, err)
	}
	out := buf.String()
	if !strings.HasPrefix(out, "\uFEFFKode,") || !strings.Contains(out, "\r\n") || !strings.Contains(out, "Tim Garuda") || !strings.Contains(out, "BATAL") || strings.Contains(out, "Sari") {
		t.Fatalf("isi CSV tidak sesuai:\n%s", out)
	}

	// sel berawalan rumus diberi apostrof
	create(`=HYPERLINK("x")`, "2026-11-15", 1, 1000)
	buf.Reset()
	if _, err := s.ExportCSV(ctx, "bulan_ini", now, &buf); err != nil {
		t.Fatal(err)
	}
	if !strings.Contains(buf.String(), "'=HYPERLINK") {
		t.Fatalf("sel rumus tidak diberi apostrof:\n%s", buf.String())
	}
}
