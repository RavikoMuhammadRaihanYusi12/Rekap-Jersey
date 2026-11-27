package service

import (
	"context"
	"errors"
	"path/filepath"
	"testing"

	"rekapjersey/internal/db"
	"rekapjersey/internal/repository"
)

func TestPaymentsAndTrash(t *testing.T) {
	d, err := db.Open(filepath.Join(t.TempDir(), "t.db"))
	if err != nil {
		t.Fatal(err)
	}
	defer d.Close()
	s := New(d)
	q := repository.New(d)
	ctx := context.Background()

	code, err := s.Create(ctx, OrderInput{
		Customer:  "Tim Garuda",
		OrderDate: "2026-11-22",
		Items:     []Item{{Model: "Jersey Tim", Size: "L", Qty: 2, UnitPrice: 60000}},
	}) // total 120000
	if err != nil {
		t.Fatal(err)
	}
	o, _ := q.GetOrderByCode(ctx, code)
	paidOf := func() int64 {
		row, _ := q.GetOrderByCode(ctx, code)
		return row.PaidAmount
	}
	pay := func(amount int64, confirm bool) error {
		return s.AddPayment(ctx, code, PaymentInput{Amount: amount, Method: "TRANSFER", PaidAt: "2026-11-22"}, confirm)
	}

	// validasi dan lebih bayar
	var fe FieldErrors
	if err := s.AddPayment(ctx, code, PaymentInput{Amount: 0, Method: "TUNAI", PaidAt: "2026-11-22"}, false); !errors.As(err, &fe) || fe["amount"] == "" {
		t.Fatalf("jumlah 0 harus ditolak, dapat %v", err)
	}
	if err := pay(150000, false); !errors.Is(err, ErrOverpayment) {
		t.Fatalf("lebih bayar tanpa konfirmasi harus ditolak, dapat %v", err)
	}
	if paidOf() != 0 {
		t.Fatal("pembayaran yang ditolak tidak boleh tersimpan")
	}

	// DP lalu pelunasan: paid_amount ikut berubah
	if err := pay(50000, false); err != nil || paidOf() != 50000 {
		t.Fatalf("DP: paid=%d, err %v", paidOf(), err)
	}
	if err := pay(70000, false); err != nil || paidOf() != 120000 {
		t.Fatalf("pelunasan: paid=%d, err %v", paidOf(), err)
	}
	// lebih bayar dengan konfirmasi
	if err := pay(10000, true); err != nil || paidOf() != 130000 {
		t.Fatalf("lebih bayar terkonfirmasi: paid=%d, err %v", paidOf(), err)
	}

	// batalkan pembayaran pertama (id 1); alasan wajib; tidak bisa dibatalkan dua kali
	if err := s.VoidPayment(ctx, 1, "  "); !errors.As(err, &fe) || fe["reason"] == "" {
		t.Fatalf("alasan kosong harus ditolak, dapat %v", err)
	}
	if err := s.VoidPayment(ctx, 1, "salah input"); err != nil || paidOf() != 80000 {
		t.Fatalf("void: paid=%d, err %v", paidOf(), err)
	}
	if err := s.VoidPayment(ctx, 1, "lagi"); !errors.Is(err, ErrInvalidTransition) {
		t.Fatalf("void ganda harus ditolak, dapat %v", err)
	}

	// Sampah: pesanan tidak bisa diubah, tidak bisa dihapus dua kali, bisa dipulihkan
	if err := s.Delete(ctx, code); err != nil {
		t.Fatal(err)
	}
	if err := s.Delete(ctx, code); !errors.Is(err, ErrNotFound) {
		t.Fatalf("hapus ganda harus ditolak, dapat %v", err)
	}
	if err := s.Update(ctx, code, OrderInput{
		Customer: "Tim Garuda", OrderDate: "2026-11-22",
		Items: []Item{{Model: "Jersey", Size: "L", Qty: 1, UnitPrice: 1}},
	}); !errors.Is(err, ErrNotFound) {
		t.Fatalf("ubah pesanan di Sampah harus ditolak, dapat %v", err)
	}
	if err := s.Restore(ctx, code); err != nil {
		t.Fatal(err)
	}
	if err := s.Restore(ctx, code); !errors.Is(err, ErrInvalidTransition) {
		t.Fatalf("pulih ganda harus ditolak, dapat %v", err)
	}

	// pesanan batal tidak menerima pembayaran
	if err := s.ChangeStatus(ctx, code, "BATAL"); err != nil {
		t.Fatal(err)
	}
	if err := pay(1000, true); !errors.Is(err, ErrInvalidTransition) {
		t.Fatalf("pembayaran ke pesanan batal harus ditolak, dapat %v", err)
	}

	// riwayat mencatat semua kejadian baru
	evs, _ := q.ListOrderEvents(ctx, o.ID)
	seen := map[string]bool{}
	for _, e := range evs {
		seen[e.EventType] = true
	}
	for _, want := range []string{"PAYMENT_ADDED", "PAYMENT_VOIDED", "ORDER_DELETED", "ORDER_RESTORED"} {
		if !seen[want] {
			t.Errorf("riwayat tidak memuat %s", want)
		}
	}
}
