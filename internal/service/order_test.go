package service

import (
	"context"
	"errors"
	"path/filepath"
	"testing"

	"rekapjersey/internal/db"
	"rekapjersey/internal/repository"
)

func TestOrderLifecycle(t *testing.T) {
	d, err := db.Open(filepath.Join(t.TempDir(), "t.db"))
	if err != nil {
		t.Fatal(err)
	}
	defer d.Close()
	s := New(d)
	q := repository.New(d)
	ctx := context.Background()

	in := OrderInput{
		Customer:  "Tim Garuda",
		OrderDate: "2026-11-22",
		Items: []Item{
			{Model: "Jersey Tim", Size: "L", Qty: 2, UnitPrice: 60000},
			{Model: "Jersey Tim", Size: "M", Qty: 1, UnitPrice: 60000},
		},
	}
	code, err := s.Create(ctx, in)
	if err != nil || code != "JRS-202611-0001" {
		t.Fatalf("create: %q, %v", code, err)
	}
	if code2, _ := s.Create(ctx, in); code2 != "JRS-202611-0002" {
		t.Fatalf("kode kedua = %q", code2)
	}

	o, err := q.GetOrderByCode(ctx, code)
	if err != nil || o.Total != 180000 || o.CustomerName != "Tim Garuda" {
		t.Fatalf("order: %+v, %v", o, err)
	}

	var fe FieldErrors
	if _, err := s.Create(ctx, OrderInput{Customer: "", OrderDate: "2026-11-22"}); !errors.As(err, &fe) || fe["items"] == "" {
		t.Fatalf("validasi: %v", err)
	}

	if err := s.ChangeStatus(ctx, code, "SELESAI"); !errors.Is(err, ErrInvalidTransition) {
		t.Fatalf("BARU->SELESAI harus ditolak, dapat %v", err)
	}
	if err := s.ChangeStatus(ctx, code, "DIPROSES"); err != nil {
		t.Fatal(err)
	}
	evs, _ := q.ListOrderEvents(ctx, o.ID)
	if len(evs) != 2 || evs[1].FromStatus.String != "BARU" || evs[1].ToStatus.String != "DIPROSES" {
		t.Fatalf("riwayat: %+v", evs)
	}

	in.Items = []Item{{Model: "Jersey Tim", Size: "L", Qty: 1, UnitPrice: 50000}}
	if err := s.Update(ctx, code, in); err != nil {
		t.Fatal(err)
	}
	if o, _ = q.GetOrderByCode(ctx, code); o.Total != 50000 {
		t.Fatalf("total setelah ubah = %d", o.Total)
	}

	if err := s.ChangeStatus(ctx, code, "BATAL"); err != nil {
		t.Fatal(err)
	}
	if err := s.Update(ctx, code, in); !errors.Is(err, ErrInvalidTransition) {
		t.Fatalf("pesanan batal harus terkunci, dapat %v", err)
	}
}
