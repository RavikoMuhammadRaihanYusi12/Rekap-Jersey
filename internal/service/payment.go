package service

import (
	"context"
	"database/sql"
	"encoding/json"
	"errors"
	"slices"
	"strings"
	"time"

	"rekapjersey/internal/repository"
)

// ErrOverpayment dikembalikan saat pembayaran melebihi sisa tagihan tanpa konfirmasi (PRD FR-10).
var ErrOverpayment = errors.New("jumlah melebihi sisa tagihan")

var methods = []string{"TUNAI", "TRANSFER", "LAINNYA"}

type PaymentInput struct {
	Amount int64
	Method string
	PaidAt string
	Note   string
}

// AddPayment mencatat pembayaran dan menyinkronkan paid_amount dalam satu transaksi.
func (s *Service) AddPayment(ctx context.Context, code string, in PaymentInput, confirmOver bool) error {
	f := FieldErrors{}
	if in.Amount <= 0 {
		f["amount"] = "Jumlah harus lebih dari 0."
	}
	if !slices.Contains(methods, in.Method) {
		f["method"] = "Pilih metode pembayaran."
	}
	if _, err := time.Parse(time.DateOnly, in.PaidAt); err != nil {
		f["paidAt"] = "Tanggal bayar tidak valid."
	}
	if len(f) > 0 {
		return f
	}

	now := nowUTC()
	return s.write(ctx, func(q *repository.Queries) error {
		o, err := findOrder(ctx, q, code)
		if err != nil {
			return err
		}
		if o.Status == "BATAL" {
			return ErrInvalidTransition
		}
		paid, err := q.SumActivePayments(ctx, o.ID)
		if err != nil {
			return err
		}
		if in.Amount > o.Total-paid && !confirmOver {
			return ErrOverpayment
		}
		if _, err := q.CreatePayment(ctx, repository.CreatePaymentParams{
			OrderID: o.ID,
			Amount:  in.Amount,
			Method:  in.Method,
			PaidAt:  in.PaidAt,
			Note:    nullStr(in.Note),
		}); err != nil {
			return err
		}
		if _, err := syncPaid(ctx, q, o.ID, now); err != nil {
			return err
		}
		payload, _ := json.Marshal(map[string]any{"amount": in.Amount, "method": in.Method})
		return q.InsertOrderEvent(ctx, repository.InsertOrderEventParams{
			OrderID:     o.ID,
			EventType:   "PAYMENT_ADDED",
			PayloadJson: nullStr(string(payload)),
			CreatedAt:   now,
		})
	})
}

// VoidPayment menandai pembayaran batal. Baris pembayaran tidak dihapus (FR-12).
func (s *Service) VoidPayment(ctx context.Context, paymentID int64, reason string) error {
	reason = strings.TrimSpace(reason)
	if reason == "" {
		return FieldErrors{"reason": "Alasan wajib diisi."}
	}
	now := nowUTC()
	return s.write(ctx, func(q *repository.Queries) error {
		p, err := q.GetPayment(ctx, paymentID)
		if errors.Is(err, sql.ErrNoRows) {
			return ErrNotFound
		}
		if err != nil {
			return err
		}
		if p.VoidedAt.Valid {
			return ErrInvalidTransition
		}
		o, err := q.GetOrderByID(ctx, p.OrderID)
		if err != nil {
			return err
		}
		if o.DeletedAt.Valid {
			return ErrNotFound
		}
		if err := q.MarkPaymentVoided(ctx, repository.MarkPaymentVoidedParams{
			VoidedAt: nullStr(now), ID: p.ID,
		}); err != nil {
			return err
		}
		if _, err := syncPaid(ctx, q, o.ID, now); err != nil {
			return err
		}
		payload, _ := json.Marshal(map[string]any{"reason": reason, "amount": p.Amount})
		return q.InsertOrderEvent(ctx, repository.InsertOrderEventParams{
			OrderID:     o.ID,
			EventType:   "PAYMENT_VOIDED",
			PayloadJson: nullStr(string(payload)),
			CreatedAt:   now,
		})
	})
}

// syncPaid menghitung ulang paid_amount dari pembayaran yang belum dibatalkan.
func syncPaid(ctx context.Context, q *repository.Queries, orderID int64, now string) (int64, error) {
	paid, err := q.SumActivePayments(ctx, orderID)
	if err != nil {
		return 0, err
	}
	return paid, q.SetOrderPaid(ctx, repository.SetOrderPaidParams{
		PaidAmount: paid, UpdatedAt: now, ID: orderID,
	})
}
