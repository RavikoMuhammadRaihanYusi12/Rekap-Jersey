package service

import (
	"context"
	"errors"
	"path/filepath"
	"testing"

	"rekapjersey/internal/db"
	"rekapjersey/internal/repository"
)

func TestCreateWithDownPayment(t *testing.T) {
	d, err := db.Open(filepath.Join(t.TempDir(), "t.db"))
	if err != nil {
		t.Fatal(err)
	}
	defer d.Close()
	s := New(d)
	q := repository.New(d)
	ctx := context.Background()

	in := OrderInput{
		Customer:  "Budi",
		OrderDate: "2026-11-22",
		Items:     []Item{{Model: "Jersey", Size: "L", Qty: 2, UnitPrice: 60000}}, // total 120000
	}

	// DP lebih besar dari total ditolak, dan tidak ada pesanan yang tersimpan
	in.DownPayment = 200000
	var fe FieldErrors
	if _, err := s.Create(ctx, in); !errors.As(err, &fe) || fe["downPayment"] == "" {
		t.Fatalf("DP melebihi total harus ditolak, dapat %v", err)
	}
	if rows, _ := s.ListCustomers(ctx); len(rows) != 0 {
		t.Fatal("pesanan gagal tidak boleh menyisakan pelanggan")
	}

	// DP valid: pesanan, paid_amount, dan riwayat tersimpan bersama
	in.DownPayment = 50000
	code, err := s.Create(ctx, in)
	if err != nil {
		t.Fatal(err)
	}
	o, _ := q.GetOrderByCode(ctx, code)
	if o.PaidAmount != 50000 || o.Total != 120000 {
		t.Fatalf("paid %d, total %d", o.PaidAmount, o.Total)
	}
	evs, _ := q.ListOrderEvents(ctx, o.ID)
	var created, paid bool
	for _, e := range evs {
		created = created || e.EventType == "ORDER_CREATED"
		paid = paid || e.EventType == "PAYMENT_ADDED"
	}
	if !created || !paid {
		t.Fatalf("riwayat tidak lengkap: %+v", evs)
	}
}
