package service

import (
	"errors"
	"time"
	_ "time/tzdata" // zona WIB tetap tersedia di Windows tanpa zoneinfo sistem
)

var ErrInvalidPeriod = errors.New("periode tidak dikenal")

// wib dipakai untuk tanggal periode dan tampilan (PRD ADR-7).
var wib, _ = time.LoadLocation("Asia/Jakarta")

// PeriodRange mengembalikan tanggal awal dan akhir (YYYY-MM-DD, WIB) untuk periode.
func PeriodRange(period string, now time.Time) (from, to string, err error) {
	n := now.In(wib)
	y, m, _ := n.Date()
	day := func(t time.Time) string { return t.Format(time.DateOnly) }
	today := day(n)
	switch period {
	case "bulan_ini":
		return day(time.Date(y, m, 1, 0, 0, 0, 0, wib)), today, nil
	case "bulan_lalu":
		return day(time.Date(y, m-1, 1, 0, 0, 0, 0, wib)), day(time.Date(y, m, 0, 0, 0, 0, 0, wib)), nil
	case "3_bulan":
		return day(time.Date(y, m-2, 1, 0, 0, 0, 0, wib)), today, nil
	case "tahun_ini":
		return day(time.Date(y, 1, 1, 0, 0, 0, 0, wib)), today, nil
	}
	return "", "", ErrInvalidPeriod
}
