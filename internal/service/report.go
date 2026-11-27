package service

import (
	"context"
	"encoding/csv"
	"io"
	"strconv"
	"strings"
	"time"

	"rekapjersey/internal/repository"
)

// PageSize jumlah baris per halaman untuk daftar riwayat (PRD FR-03, FR-14).
const PageSize = 50

// KPI memuat angka kartu dashboard (PRD FR-16). Nilai dalam rupiah.
type KPI struct {
	OrderCount, Revenue, CashIn, Receivable int64
}

// Dashboard menghitung KPI untuk periode. Pesanan batal dan terhapus tidak ikut omzet dan piutang.
func (s *Service) Dashboard(ctx context.Context, period string, now time.Time) (KPI, error) {
	from, to, err := PeriodRange(period, now)
	if err != nil {
		return KPI{}, err
	}
	q := repository.New(s.db)
	var k KPI
	if k.OrderCount, err = q.PeriodOrderCount(ctx, repository.PeriodOrderCountParams{FromDate: from, ToDate: to}); err != nil {
		return KPI{}, err
	}
	if k.Revenue, err = q.PeriodRevenue(ctx, repository.PeriodRevenueParams{FromDate: from, ToDate: to}); err != nil {
		return KPI{}, err
	}
	if k.CashIn, err = q.PeriodCashIn(ctx, repository.PeriodCashInParams{FromDate: from, ToDate: to}); err != nil {
		return KPI{}, err
	}
	if k.Receivable, err = q.TotalReceivable(ctx); err != nil {
		return KPI{}, err
	}
	return k, nil
}

// ListEvents menampilkan riwayat lintas pesanan, terbaru dulu. eventType kosong berarti semua jenis.
func (s *Service) ListEvents(ctx context.Context, eventType string, page int64) ([]repository.ListEventsRow, int64, error) {
	if page < 1 {
		page = 1
	}
	q := repository.New(s.db)
	var et any // nil membuat filter IS NULL lolos
	if eventType != "" {
		et = eventType
	}
	total, err := q.CountEvents(ctx, et)
	if err != nil {
		return nil, 0, err
	}
	rows, err := q.ListEvents(ctx, repository.ListEventsParams{
		EventType:  et,
		PageLimit:  PageSize,
		PageOffset: (page - 1) * PageSize,
	})
	return rows, total, err
}

// ListCustomers menampilkan pelanggan dengan jumlah pesanan aktif dan piutangnya.
func (s *Service) ListCustomers(ctx context.Context) ([]repository.ListCustomerSummariesRow, error) {
	return repository.New(s.db).ListCustomerSummaries(ctx)
}

var csvHeader = []string{
	"Kode", "Tanggal Pesan", "Pelanggan", "Status", "Model", "Ukuran",
	"Nama Punggung", "Nomor", "Bahan", "Jenis Sablon", "Qty", "Harga Satuan", "Subtotal",
}

// ExportCSV menulis item pesanan pada periode ke w sebagai CSV dengan BOM UTF-8 dan CRLF.
// Sel teks yang diawali = + - @ atau tab/CR diberi apostrof agar spreadsheet tidak menjalankannya sebagai rumus.
// Mengembalikan jumlah baris item.
func (s *Service) ExportCSV(ctx context.Context, period string, now time.Time, w io.Writer) (int, error) {
	from, to, err := PeriodRange(period, now)
	if err != nil {
		return 0, err
	}
	rows, err := repository.New(s.db).ExportItemsInRange(ctx, repository.ExportItemsInRangeParams{
		FromDate: from, ToDate: to,
	})
	if err != nil {
		return 0, err
	}
	if _, err := io.WriteString(w, "\uFEFF"); err != nil {
		return 0, err
	}
	cw := csv.NewWriter(w)
	cw.UseCRLF = true
	if err := cw.Write(csvHeader); err != nil {
		return 0, err
	}
	for _, r := range rows {
		if err := cw.Write([]string{
			safeCell(r.OrderCode), r.OrderDate, safeCell(r.CustomerName), r.Status,
			safeCell(r.ModelName), r.Size, safeCell(r.PlayerName.String), safeCell(r.PlayerNumber.String),
			safeCell(r.Material.String), safeCell(r.PrintType.String),
			strconv.FormatInt(r.Qty, 10), strconv.FormatInt(r.UnitPrice, 10), strconv.FormatInt(r.LineTotal, 10),
		}); err != nil {
			return 0, err
		}
	}
	cw.Flush()
	return len(rows), cw.Error()
}

func safeCell(s string) string {
	if s != "" && strings.ContainsRune("=+-@\t\r", rune(s[0])) {
		return "'" + s
	}
	return s
}
