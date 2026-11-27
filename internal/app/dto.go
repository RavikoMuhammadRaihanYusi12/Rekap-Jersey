package app

import (
	"encoding/json"
	"errors"
	"log/slog"

	"rekapjersey/internal/service"
)

// Bentuk JSON input dari frontend. Nama kunci mengikuti lib/api di frontend (camelCase).

type ItemDTO struct {
	Model        string `json:"model"`
	Size         string `json:"size"`
	PlayerName   string `json:"playerName"`
	PlayerNumber string `json:"playerNumber"`
	Material     string `json:"material"`
	PrintType    string `json:"printType"`
	Qty          int64  `json:"qty"`
	UnitPrice    int64  `json:"unitPrice"`
	Notes        string `json:"notes"`
	Sleeve       string `json:"sleeve"`
	Collar       string `json:"collar"`
	Buttons      string `json:"buttons"`
	BonusQty     int64  `json:"bonusQty"`
}

type OrderInput struct {
	Customer        string    `json:"customer"`
	OrderDate       string    `json:"orderDate"`
	DueDate         string    `json:"dueDate"`
	ShippingAddress string    `json:"shippingAddress"`
	Notes           string    `json:"notes"`
	Items           []ItemDTO `json:"items"`
	DownPayment     int64     `json:"downPayment"`
}

type PaymentInput struct {
	Amount int64  `json:"amount"`
	Method string `json:"method"`
	PaidAt string `json:"paidAt"`
	Note   string `json:"note"`
}

type KPI struct {
	OrderCount int64 `json:"orderCount"`
	Revenue    int64 `json:"revenue"`
	CashIn     int64 `json:"cashIn"`
	Receivable int64 `json:"receivable"`
}

type EventDTO struct {
	ID         int64  `json:"id"`
	OrderCode  string `json:"orderCode"`
	EventType  string `json:"eventType"`
	FromStatus string `json:"fromStatus"`
	ToStatus   string `json:"toStatus"`
	At         string `json:"at"`
	Payload    string `json:"payload"`
}

type EventPage struct {
	Rows  []EventDTO `json:"rows"`
	Total int64      `json:"total"`
}

type CustomerDTO struct {
	Name       string `json:"name"`
	OrderCount int64  `json:"orderCount"`
	Receivable int64  `json:"receivable"`
}

func (in OrderInput) toService() service.OrderInput {
	items := make([]service.Item, 0, len(in.Items))
	for _, it := range in.Items {
		items = append(items, service.Item{
			Model: it.Model, Size: it.Size, PlayerName: it.PlayerName, PlayerNumber: it.PlayerNumber,
			Material: it.Material, PrintType: it.PrintType, Qty: it.Qty, UnitPrice: it.UnitPrice, Notes: it.Notes,
			Sleeve: it.Sleeve, Collar: it.Collar, Buttons: it.Buttons, BonusQty: it.BonusQty,
		})
	}
	return service.OrderInput{
		Customer: in.Customer, OrderDate: in.OrderDate, DueDate: in.DueDate,
		ShippingAddress: in.ShippingAddress, Notes: in.Notes, Items: items, DownPayment: in.DownPayment,
	}
}

// apiError membawa kode dan kolom error ke frontend (PRD 7.9).
// Wails hanya meneruskan teks error, jadi Error() mengembalikan JSON.
type apiError struct {
	Code    string            `json:"code"`
	Message string            `json:"message"`
	Fields  map[string]string `json:"fields,omitempty"`
}

func (e *apiError) Error() string {
	b, _ := json.Marshal(e)
	return string(b)
}

// toAPIError memetakan error service ke kode PRD 7.9. Detail mentah hanya masuk log.
func toAPIError(err error) error {
	if err == nil {
		return nil
	}
	var fe service.FieldErrors
	switch {
	case errors.As(err, &fe):
		return &apiError{Code: "VALIDATION_ERROR", Message: "Data tidak valid.", Fields: fe}
	case errors.Is(err, service.ErrNotFound):
		return &apiError{Code: "NOT_FOUND", Message: "Data tidak ditemukan."}
	case errors.Is(err, service.ErrInvalidTransition):
		return &apiError{Code: "INVALID_TRANSITION", Message: "Perubahan ini tidak diizinkan."}
	case errors.Is(err, service.ErrOverpayment):
		return &apiError{Code: "OVERPAYMENT", Message: "Jumlah melebihi sisa tagihan. Lanjutkan jika ini kelebihan bayar."}
	case errors.Is(err, service.ErrInvalidPeriod):
		return &apiError{Code: "VALIDATION_ERROR", Message: "Periode tidak dikenal."}
	}
	slog.Error("operasi gagal", "err", err)
	return &apiError{Code: "INTERNAL", Message: "Terjadi kesalahan. Coba lagi."}
}
