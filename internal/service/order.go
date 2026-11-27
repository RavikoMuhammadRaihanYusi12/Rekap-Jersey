package service

import (
	"context"
	"database/sql"
	"errors"
	"fmt"
	"slices"
	"strings"
	"time"

	"rekapjersey/internal/repository"
)

var (
	ErrNotFound          = errors.New("pesanan tidak ditemukan")
	ErrInvalidTransition = errors.New("perubahan ini tidak diizinkan")
)

// FieldErrors memetakan nama kolom ke pesan, sesuai bentuk error di PRD 7.9.
type FieldErrors map[string]string

func (f FieldErrors) Error() string { return "data tidak valid" }

type Item struct {
	Model, Size, PlayerName, PlayerNumber, Material, PrintType, Notes, Sleeve, Collar, Buttons string
	Qty, UnitPrice, BonusQty                                                                   int64
}

type OrderInput struct {
	Customer, OrderDate, DueDate, ShippingAddress, Notes string
	DownPayment                                          int64
	Items                                                []Item
}

// Transisi status (PRD 7.8). Status final tidak punya entri.
var transitions = map[string][]string{
	"BARU":         {"DIPROSES", "BATAL"},
	"DIPROSES":     {"SIAP_DIAMBIL", "BARU", "BATAL"},
	"SIAP_DIAMBIL": {"SELESAI", "DIPROSES", "BATAL"},
}

var sizes = []string{"S", "M", "L", "XL", "2XL", "3XL", "Anak"}

type Service struct{ db *sql.DB }

func New(db *sql.DB) *Service { return &Service{db: db} }

// Create menyimpan pesanan baru dan mengembalikan kodenya.
func (s *Service) Create(ctx context.Context, in OrderInput) (string, error) {
	in.Items = normalizeItems(in.Items)
	if err := validate(in); err != nil {
		return "", err
	}
	now := nowUTC()
	var code string
	err := s.write(ctx, func(q *repository.Queries) error {
		custID, err := customerID(ctx, q, in.Customer, now)
		if err != nil {
			return err
		}
		period := in.OrderDate[:4] + in.OrderDate[5:7]
		seq, err := q.NextOrderSeq(ctx, period)
		if err != nil {
			return err
		}
		code = fmt.Sprintf("JRS-%s-%04d", period, seq)
		o, err := q.CreateOrder(ctx, repository.CreateOrderParams{
			OrderCode:       code,
			CustomerID:      custID,
			OrderDate:       in.OrderDate,
			DueDate:         nullStr(in.DueDate),
			Status:          "BARU",
			Total:           totalOf(in.Items),
			ShippingAddress: nullStr(in.ShippingAddress),
			Notes:           nullStr(in.Notes),
			CreatedAt:       now,
			UpdatedAt:       now,
		})
		if err != nil {
			return err
		}
		if err := insertItems(ctx, q, o.ID, in.Items); err != nil {
			return err
		}
		if err := q.InsertOrderEvent(ctx, repository.InsertOrderEventParams{
			OrderID: o.ID, EventType: "ORDER_CREATED", CreatedAt: now,
		}); err != nil {
			return err
		}
		if in.DownPayment == 0 {
			return nil
		}
		// DP dicatat di transaksi yang sama. Jika gagal, pesanan ikut dibatalkan.
		if _, err := q.CreatePayment(ctx, repository.CreatePaymentParams{
			OrderID: o.ID, Amount: in.DownPayment, Method: "TRANSFER", PaidAt: in.OrderDate, Note: nullStr("DP"),
		}); err != nil {
			return err
		}
		if _, err := syncPaid(ctx, q, o.ID, now); err != nil {
			return err
		}
		return q.InsertOrderEvent(ctx, repository.InsertOrderEventParams{
			OrderID:     o.ID,
			EventType:   "PAYMENT_ADDED",
			PayloadJson: nullStr(fmt.Sprintf(`{"amount":%d,"method":"TRANSFER"}`, in.DownPayment)),
			CreatedAt:   now,
		})
	})
	return code, err
}

// Update mengganti data dan item pesanan. Pesanan SELESAI dan BATAL tidak bisa diubah.
func (s *Service) Update(ctx context.Context, code string, in OrderInput) error {
	in.Items = normalizeItems(in.Items)
	if err := validate(in); err != nil {
		return err
	}
	now := nowUTC()
	return s.write(ctx, func(q *repository.Queries) error {
		o, err := findOrder(ctx, q, code)
		if err != nil {
			return err
		}
		if o.Status == "SELESAI" || o.Status == "BATAL" {
			return ErrInvalidTransition
		}
		custID, err := customerID(ctx, q, in.Customer, now)
		if err != nil {
			return err
		}
		if err := q.UpdateOrderHeader(ctx, repository.UpdateOrderHeaderParams{
			CustomerID:      custID,
			OrderDate:       in.OrderDate,
			DueDate:         nullStr(in.DueDate),
			Total:           totalOf(in.Items),
			ShippingAddress: nullStr(in.ShippingAddress),
			Notes:           nullStr(in.Notes),
			UpdatedAt:       now,
			ID:              o.ID,
		}); err != nil {
			return err
		}
		if err := q.DeleteOrderItems(ctx, o.ID); err != nil {
			return err
		}
		if err := insertItems(ctx, q, o.ID, in.Items); err != nil {
			return err
		}
		return q.InsertOrderEvent(ctx, repository.InsertOrderEventParams{
			OrderID: o.ID, EventType: "ORDER_UPDATED", CreatedAt: now,
		})
	})
}

// ChangeStatus memindahkan status hanya lewat transisi yang diizinkan.
func (s *Service) ChangeStatus(ctx context.Context, code, to string) error {
	now := nowUTC()
	return s.write(ctx, func(q *repository.Queries) error {
		o, err := findOrder(ctx, q, code)
		if err != nil {
			return err
		}
		if !slices.Contains(transitions[o.Status], to) {
			return ErrInvalidTransition
		}
		if err := q.UpdateOrderStatus(ctx, repository.UpdateOrderStatusParams{
			Status: to, UpdatedAt: now, ID: o.ID,
		}); err != nil {
			return err
		}
		return q.InsertOrderEvent(ctx, repository.InsertOrderEventParams{
			OrderID:    o.ID,
			EventType:  "STATUS_CHANGED",
			FromStatus: nullStr(o.Status),
			ToStatus:   nullStr(to),
			CreatedAt:  now,
		})
	})
}

// write menjalankan fn dalam satu transaksi. Gagal sekali, semua perubahan dibatalkan.
func (s *Service) write(ctx context.Context, fn func(q *repository.Queries) error) error {
	tx, err := s.db.BeginTx(ctx, nil)
	if err != nil {
		return err
	}
	defer tx.Rollback()
	if err := fn(repository.New(tx)); err != nil {
		return err
	}
	return tx.Commit()
}

func findOrder(ctx context.Context, q *repository.Queries, code string) (repository.GetOrderByCodeRow, error) {
	o, err := q.GetOrderByCode(ctx, code)
	if errors.Is(err, sql.ErrNoRows) || (err == nil && o.DeletedAt.Valid) {
		return o, ErrNotFound
	}
	return o, err
}

func customerID(ctx context.Context, q *repository.Queries, name, now string) (int64, error) {
	name = strings.TrimSpace(name)
	c, err := q.FindCustomerByName(ctx, name)
	if errors.Is(err, sql.ErrNoRows) {
		c, err = q.CreateCustomer(ctx, repository.CreateCustomerParams{Name: name, CreatedAt: now, UpdatedAt: now})
	}
	return c.ID, err
}

func insertItems(ctx context.Context, q *repository.Queries, orderID int64, items []Item) error {
	for _, it := range items {
		if err := q.CreateOrderItem(ctx, repository.CreateOrderItemParams{
			OrderID:      orderID,
			ModelName:    it.Model,
			Size:         it.Size,
			PlayerName:   nullStr(it.PlayerName),
			PlayerNumber: nullStr(it.PlayerNumber),
			Material:     nullStr(it.Material),
			PrintType:    nullStr(it.PrintType),
			Qty:          it.Qty,
			UnitPrice:    it.UnitPrice,
			LineTotal:    lineTotalOf(it),
			Sleeve:       it.Sleeve,
			Collar:       it.Collar,
			Buttons:      nullStr(it.Buttons),
			BonusQty:     it.BonusQty,
			Notes:        nullStr(it.Notes),
		}); err != nil {
			return err
		}
	}
	return nil
}

func validate(in OrderInput) error {
	f := FieldErrors{}
	if strings.TrimSpace(in.Customer) == "" {
		f["customer"] = "Nama pelanggan wajib diisi."
	}
	if _, err := time.Parse(time.DateOnly, in.OrderDate); err != nil {
		f["orderDate"] = "Tanggal pesan tidak valid."
	}
	if in.DueDate != "" {
		if _, err := time.Parse(time.DateOnly, in.DueDate); err != nil {
			f["dueDate"] = "Tanggal tenggat tidak valid."
		} else if in.DueDate < in.OrderDate {
			f["dueDate"] = "Tenggat tidak boleh sebelum tanggal pesan."
		}
	}
	if len(in.Items) == 0 {
		f["items"] = "Minimal satu item."
	}
	for i, it := range in.Items {
		if strings.TrimSpace(it.Model) == "" {
			f[fmt.Sprintf("items[%d].model", i)] = "Wajib diisi."
		}
		if !slices.Contains(sizes, it.Size) {
			f[fmt.Sprintf("items[%d].size", i)] = "Pilih ukuran."
		}
		if it.Qty < 1 {
			f[fmt.Sprintf("items[%d].qty", i)] = "Minimal 1."
		}
		if it.UnitPrice < 0 {
			f[fmt.Sprintf("items[%d].unitPrice", i)] = "Minimal 0."
		}
		if !slices.Contains(sleeves, it.Sleeve) {
			f[fmt.Sprintf("items[%d].sleeve", i)] = "Pilih lengan."
		}
		if !slices.Contains(collars, it.Collar) {
			f[fmt.Sprintf("items[%d].collar", i)] = "Pilih kerah."
		}
		if it.BonusQty < 0 {
			f[fmt.Sprintf("items[%d].bonusQty", i)] = "Minimal 0."
		}
	}
	if in.DownPayment < 0 || in.DownPayment > totalOf(in.Items) {
		f["downPayment"] = "DP harus antara 0 dan total pesanan."
	}
	if len(f) > 0 {
		return f
	}
	return nil
}

func totalOf(items []Item) int64 {
	var t int64
	for _, it := range items {
		t += lineTotalOf(it)
	}
	return t
}

func nullStr(s string) sql.NullString { return sql.NullString{String: s, Valid: s != ""} }

func nowUTC() string { return time.Now().UTC().Format(time.RFC3339) }
