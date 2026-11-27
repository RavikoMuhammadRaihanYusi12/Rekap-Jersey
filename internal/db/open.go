package db

import (
	"database/sql"
	"embed"
	"fmt"

	"github.com/pressly/goose/v3"
	_ "modernc.org/sqlite"
)

//go:embed migrations/*.sql
var migrations embed.FS

// Open membuka berkas SQLite, memasang PRAGMA (PRD 7.6), lalu menjalankan migrasi.
// ponytail: satu koneksi untuk semua query. Upgrade: pool baca terpisah bila dashboard melambat.
// ponytail: tidak ada backup otomatis sebelum migrasi dan tidak ada cek versi lebih baru (PRD 7.6, 11). Tambahkan sebelum rilis.
func Open(path string) (*sql.DB, error) {
	d, err := sql.Open("sqlite", path)
	if err != nil {
		return nil, err
	}
	d.SetMaxOpenConns(1)
	for _, p := range []string{
		"PRAGMA journal_mode = WAL",
		"PRAGMA foreign_keys = ON",
		"PRAGMA busy_timeout = 5000",
		"PRAGMA synchronous = NORMAL",
	} {
		if _, err := d.Exec(p); err != nil {
			d.Close()
			return nil, fmt.Errorf("%s: %w", p, err)
		}
	}
	goose.SetBaseFS(migrations)
	if err := goose.SetDialect("sqlite3"); err != nil {
		d.Close()
		return nil, err
	}
	if err := goose.Up(d, "migrations"); err != nil {
		d.Close()
		return nil, fmt.Errorf("migrasi: %w", err)
	}
	return d, nil
}
