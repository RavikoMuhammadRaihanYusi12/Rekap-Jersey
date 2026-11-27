package app

import (
	"context"
	"database/sql"
	"fmt"
	"os"
	"path/filepath"
	"time"

	"github.com/wailsapp/wails/v2/pkg/runtime"

	"rekapjersey/internal/db"
	"rekapjersey/internal/service"
)

// App adalah adapter tipis ke Wails (PRD ADR-2). Aturan bisnis ada di service.
type App struct {
	ctx context.Context
	db  *sql.DB
	svc *service.Service
}

// Open membuka database di path dan menyiapkan service.
func Open(path string) (*App, error) {
	if err := os.MkdirAll(filepath.Dir(path), 0o755); err != nil {
		return nil, fmt.Errorf("membuat folder data: %w", err)
	}
	d, err := db.Open(path)
	if err != nil {
		return nil, err
	}
	return &App{ctx: context.Background(), db: d, svc: service.New(d)}, nil
}

// Startup dipanggil Wails saat jendela dibuka. Context dipakai untuk dialog berkas.
func (a *App) Startup(ctx context.Context) { a.ctx = ctx }

// Shutdown menutup database saat aplikasi ditutup.
func (a *App) Shutdown(context.Context) { a.db.Close() }

func (a *App) ListOrders(f service.OrderFilter) (service.OrderPage, error) {
	p, err := a.svc.ListOrders(a.ctx, f)
	return p, toAPIError(err)
}

func (a *App) GetOrder(code string) (service.OrderDetail, error) {
	d, err := a.svc.GetOrder(a.ctx, code)
	return d, toAPIError(err)
}

// CreateOrder mengembalikan kode pesanan baru. Frontend memanggil GetOrder untuk detailnya.
func (a *App) CreateOrder(in OrderInput) (string, error) {
	code, err := a.svc.Create(a.ctx, in.toService())
	return code, toAPIError(err)
}

func (a *App) UpdateOrder(code string, in OrderInput) error {
	return toAPIError(a.svc.Update(a.ctx, code, in.toService()))
}

func (a *App) ChangeStatus(code, to string) error {
	return toAPIError(a.svc.ChangeStatus(a.ctx, code, to))
}

func (a *App) DeleteOrder(code string) error {
	return toAPIError(a.svc.Delete(a.ctx, code))
}

func (a *App) RestoreOrder(code string) error {
	return toAPIError(a.svc.Restore(a.ctx, code))
}

func (a *App) ListTrash() ([]service.TrashRow, error) {
	rows, err := a.svc.ListTrash(a.ctx)
	return rows, toAPIError(err)
}

func (a *App) AddPayment(code string, in PaymentInput, confirmOver bool) error {
	return toAPIError(a.svc.AddPayment(a.ctx, code, service.PaymentInput{
		Amount: in.Amount, Method: in.Method, PaidAt: in.PaidAt, Note: in.Note,
	}, confirmOver))
}

func (a *App) VoidPayment(paymentID int64, reason string) error {
	return toAPIError(a.svc.VoidPayment(a.ctx, paymentID, reason))
}

func (a *App) ListEvents(eventType string, page int64) (EventPage, error) {
	rows, total, err := a.svc.ListEvents(a.ctx, eventType, page)
	if err != nil {
		return EventPage{}, toAPIError(err)
	}
	out := EventPage{Rows: make([]EventDTO, 0, len(rows)), Total: total}
	for _, r := range rows {
		out.Rows = append(out.Rows, EventDTO{
			ID:         r.ID,
			OrderCode:  r.OrderCode,
			EventType:  r.EventType,
			FromStatus: r.FromStatus.String,
			ToStatus:   r.ToStatus.String,
			At:         r.CreatedAt,
			Payload:    r.PayloadJson.String,
		})
	}
	return out, nil
}

func (a *App) ListCustomers() ([]CustomerDTO, error) {
	rows, err := a.svc.ListCustomers(a.ctx)
	if err != nil {
		return nil, toAPIError(err)
	}
	out := make([]CustomerDTO, 0, len(rows))
	for _, r := range rows {
		out = append(out, CustomerDTO{Name: r.Name, OrderCount: r.OrderCount, Receivable: r.Receivable})
	}
	return out, nil
}

func (a *App) Dashboard(period string) (KPI, error) {
	k, err := a.svc.Dashboard(a.ctx, period, time.Now())
	if err != nil {
		return KPI{}, toAPIError(err)
	}
	return KPI{OrderCount: k.OrderCount, Revenue: k.Revenue, CashIn: k.CashIn, Receivable: k.Receivable}, nil
}

// ExportCSV meminta lokasi berkas lewat dialog simpan, lalu menulis item periode ke sana.
// Mengembalikan 0 tanpa error jika pengguna membatalkan dialog.
func (a *App) ExportCSV(period string) (int, error) {
	if _, _, err := service.PeriodRange(period, time.Now()); err != nil {
		return 0, toAPIError(err)
	}
	path, err := runtime.SaveFileDialog(a.ctx, runtime.SaveDialogOptions{
		DefaultFilename: "rekapjersey-" + period + ".csv",
		Filters:         []runtime.FileFilter{{DisplayName: "CSV (*.csv)", Pattern: "*.csv"}},
	})
	if err != nil {
		return 0, toAPIError(err)
	}
	if path == "" {
		return 0, nil
	}
	// ponytail: berkas ditulis langsung. Jika ekspor gagal di tengah, berkas parsial tertinggal.
	f, err := os.Create(path)
	if err != nil {
		return 0, toAPIError(err)
	}
	n, err := a.svc.ExportCSV(a.ctx, period, time.Now(), f)
	if cerr := f.Close(); err == nil {
		err = cerr
	}
	return n, toAPIError(err)
}

// BackupNow meminta lokasi lewat dialog lalu menyalin database ke sana.
// Berkas yang sudah ada tidak ditimpa. Mengembalikan path kosong jika dibatalkan.
func (a *App) BackupNow() (string, error) {
	path, err := runtime.SaveFileDialog(a.ctx, runtime.SaveDialogOptions{
		DefaultFilename: "rekapjersey-backup-" + time.Now().Format(time.DateOnly) + ".db",
		Filters:         []runtime.FileFilter{{DisplayName: "Cadangan SQLite (*.db)", Pattern: "*.db"}},
	})
	if err != nil {
		return "", toAPIError(err)
	}
	if path == "" {
		return "", nil
	}
	if _, err := os.Stat(path); err == nil {
		return "", &apiError{Code: "VALIDATION_ERROR", Message: "Berkas sudah ada. Pilih nama lain."}
	}
	if err := db.Backup(a.db, path); err != nil {
		return "", toAPIError(err)
	}
	return path, nil
}
