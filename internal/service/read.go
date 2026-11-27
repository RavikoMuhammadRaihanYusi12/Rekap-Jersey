package service

import (
	"context"
	"strings"

	"rekapjersey/internal/repository"
)

// OrderFilter memilih daftar pesanan aktif. Status kosong berarti semua status.
type OrderFilter struct {
	Query  string `json:"query"`
	Status string `json:"status"`
	Page   int64  `json:"page"`
}

// OrderRow satu baris daftar pesanan.
type OrderRow struct {
	Code      string `json:"code"`
	Customer  string `json:"customer"`
	OrderDate string `json:"orderDate"`
	DueDate   string `json:"dueDate"`
	Status    string `json:"status"`
	PayStatus string `json:"payStatus"`
	Total     int64  `json:"total"`
	Paid      int64  `json:"paid"`
}

type OrderPage struct {
	Rows  []OrderRow `json:"rows"`
	Total int64      `json:"total"`
}

type ItemRow struct {
	Model        string `json:"model"`
	Size         string `json:"size"`
	PlayerName   string `json:"playerName"`
	PlayerNumber string `json:"playerNumber"`
	Material     string `json:"material"`
	PrintType    string `json:"printType"`
	Qty          int64  `json:"qty"`
	UnitPrice    int64  `json:"unitPrice"`
	LineTotal    int64  `json:"lineTotal"`
	Sleeve       string `json:"sleeve"`
	Collar       string `json:"collar"`
	Buttons      string `json:"buttons"`
	BonusQty     int64  `json:"bonusQty"`
	Notes        string `json:"notes"`
}

type PaymentRow struct {
	ID       int64  `json:"id"`
	Amount   int64  `json:"amount"`
	Method   string `json:"method"`
	PaidAt   string `json:"paidAt"`
	Note     string `json:"note"`
	VoidedAt string `json:"voidedAt"`
}

// OrderDetail memuat pesanan lengkap dengan item dan pembayaran.
type OrderDetail struct {
	OrderRow
	ShippingAddress string       `json:"shippingAddress"`
	Notes           string       `json:"notes"`
	Items           []ItemRow    `json:"items"`
	Payments        []PaymentRow `json:"payments"`
}

type TrashRow struct {
	Code      string `json:"code"`
	Customer  string `json:"customer"`
	Total     int64  `json:"total"`
	DeletedAt string `json:"deletedAt"`
}

// payStatusOf menurunkan status bayar dari angka (PRD FR-11).
func payStatusOf(paid, total int64) string {
	switch {
	case paid <= 0:
		return "BELUM_BAYAR"
	case paid < total:
		return "DP"
	default:
		return "LUNAS"
	}
}

func (s *Service) ListOrders(ctx context.Context, f OrderFilter) (OrderPage, error) {
	page := f.Page
	if page < 1 {
		page = 1
	}
	var status, pattern any
	if f.Status != "" {
		status = f.Status
	}
	if q := strings.TrimSpace(f.Query); q != "" {
		pattern = "%" + q + "%"
	}
	q := repository.New(s.db)
	total, err := q.CountActiveOrders(ctx, repository.CountActiveOrdersParams{Status: status, Pattern: pattern})
	if err != nil {
		return OrderPage{}, err
	}
	rows, err := q.ListActiveOrders(ctx, repository.ListActiveOrdersParams{
		Status:     status,
		Pattern:    pattern,
		PageLimit:  PageSize,
		PageOffset: (page - 1) * PageSize,
	})
	if err != nil {
		return OrderPage{}, err
	}
	out := OrderPage{Rows: make([]OrderRow, 0, len(rows)), Total: total}
	for _, r := range rows {
		out.Rows = append(out.Rows, OrderRow{
			Code:      r.OrderCode,
			Customer:  r.CustomerName,
			OrderDate: r.OrderDate,
			DueDate:   r.DueDate.String,
			Status:    r.Status,
			PayStatus: payStatusOf(r.PaidAmount, r.Total),
			Total:     r.Total,
			Paid:      r.PaidAmount,
		})
	}
	return out, nil
}

// GetOrder mengambil satu pesanan aktif. Pesanan di Sampah dianggap tidak ditemukan.
func (s *Service) GetOrder(ctx context.Context, code string) (OrderDetail, error) {
	q := repository.New(s.db)
	o, err := findOrder(ctx, q, code)
	if err != nil {
		return OrderDetail{}, err
	}
	items, err := q.ListOrderItems(ctx, o.ID)
	if err != nil {
		return OrderDetail{}, err
	}
	pays, err := q.ListPaymentsByOrder(ctx, o.ID)
	if err != nil {
		return OrderDetail{}, err
	}
	d := OrderDetail{
		OrderRow: OrderRow{
			Code:      o.OrderCode,
			Customer:  o.CustomerName,
			OrderDate: o.OrderDate,
			DueDate:   o.DueDate.String,
			Status:    o.Status,
			PayStatus: payStatusOf(o.PaidAmount, o.Total),
			Total:     o.Total,
			Paid:      o.PaidAmount,
		},
		ShippingAddress: o.ShippingAddress.String,
		Notes:           o.Notes.String,
		Items:           make([]ItemRow, 0, len(items)),
		Payments:        make([]PaymentRow, 0, len(pays)),
	}
	for _, it := range items {
		d.Items = append(d.Items, ItemRow{
			Model:        it.ModelName,
			Size:         it.Size,
			PlayerName:   it.PlayerName.String,
			PlayerNumber: it.PlayerNumber.String,
			Material:     it.Material.String,
			PrintType:    it.PrintType.String,
			Qty:          it.Qty,
			UnitPrice:    it.UnitPrice,
			LineTotal:    it.LineTotal,
			Notes:        it.Notes.String,
			Sleeve:       it.Sleeve,
			Collar:       it.Collar,
			Buttons:      it.Buttons.String,
			BonusQty:     it.BonusQty,
		})
	}
	for _, p := range pays {
		d.Payments = append(d.Payments, PaymentRow{
			ID:       p.ID,
			Amount:   p.Amount,
			Method:   p.Method,
			PaidAt:   p.PaidAt,
			Note:     p.Note.String,
			VoidedAt: p.VoidedAt.String,
		})
	}
	return d, nil
}

func (s *Service) ListTrash(ctx context.Context) ([]TrashRow, error) {
	rows, err := repository.New(s.db).ListTrashedOrders(ctx)
	if err != nil {
		return nil, err
	}
	out := make([]TrashRow, 0, len(rows))
	for _, r := range rows {
		out = append(out, TrashRow{
			Code:      r.OrderCode,
			Customer:  r.CustomerName,
			Total:     r.Total,
			DeletedAt: r.DeletedAt.String,
		})
	}
	return out, nil
}
