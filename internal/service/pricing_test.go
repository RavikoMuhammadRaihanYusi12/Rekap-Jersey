package service

import (
	"context"
	"errors"
	"path/filepath"
	"testing"

	"rekapjersey/internal/db"
	"rekapjersey/internal/repository"
)

func TestItemPricingAndBonus(t *testing.T) {
	d, err := db.Open(filepath.Join(t.TempDir(), "t.db"))
	if err != nil {
		t.Fatal(err)
	}
	defer d.Close()
	s := New(d)
	q := repository.New(d)
	ctx := context.Background()

	code, err := s.Create(ctx, OrderInput{
		Customer:  "Tim",
		OrderDate: "2026-11-22",
		Items: []Item{
			{Model: "A", Size: "L", Sleeve: "PANJANG", Collar: "KARET", Qty: 2, UnitPrice: 60000},
			{Model: "B", Size: "M", Sleeve: "PENDEK", Collar: "BIASA", Qty: 1, UnitPrice: 50000, BonusQty: 2},
		},
	})
	if err != nil {
		t.Fatal(err)
	}
	// 2 x (60000 + 5000 + 10000) + 1 x 50000 = 200000; bonus tidak ikut
	if o, _ := q.GetOrderByCode(ctx, code); o.Total != 200000 {
		t.Fatalf("total = %d, want 200000", o.Total)
	}
	det, err := s.GetOrder(ctx, code)
	if err != nil {
		t.Fatal(err)
	}
	if det.Items[0].LineTotal != 150000 || det.Items[1].LineTotal != 50000 || det.Items[1].BonusQty != 2 {
		t.Fatalf("items: %+v", det.Items)
	}

	// polo tanpa lengan: 50000 + 5000
	code2, err := s.Create(ctx, OrderInput{
		Customer: "Tim", OrderDate: "2026-11-22",
		Items: []Item{{Model: "C", Size: "S", Sleeve: "TANPA", Collar: "POLO", Qty: 1, UnitPrice: 50000}},
	})
	if err != nil {
		t.Fatal(err)
	}
	if o, _ := q.GetOrderByCode(ctx, code2); o.Total != 55000 {
		t.Fatalf("polo total = %d, want 55000", o.Total)
	}

	// lengan tidak dikenal dan bonus negatif ditolak
	var fe FieldErrors
	if _, err := s.Create(ctx, OrderInput{
		Customer: "Tim", OrderDate: "2026-11-22",
		Items: []Item{{Model: "D", Size: "S", Sleeve: "XL", Collar: "BIASA", Qty: 1, UnitPrice: 1}},
	}); !errors.As(err, &fe) || fe["items[0].sleeve"] == "" {
		t.Fatalf("lengan tidak valid harus ditolak, dapat %v", err)
	}
	if _, err := s.Create(ctx, OrderInput{
		Customer: "Tim", OrderDate: "2026-11-22",
		Items: []Item{{Model: "E", Size: "S", Qty: 1, UnitPrice: 1, BonusQty: -1}},
	}); !errors.As(err, &fe) || fe["items[0].bonusQty"] == "" {
		t.Fatalf("bonus negatif harus ditolak, dapat %v", err)
	}
}
