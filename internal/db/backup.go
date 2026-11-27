package db

import (
	"database/sql"
	"errors"
	"fmt"
	"os"
)

// SchemaVersion adalah versi migrasi tertinggi yang dikenal aplikasi ini.
const SchemaVersion = 2

// Backup menulis salinan konsisten database ke path lewat VACUUM INTO (PRD FR-24).
// path harus belum ada, supaya cadangan lama tidak tertimpa diam-diam.
func Backup(d *sql.DB, path string) error {
	if _, err := os.Stat(path); err == nil {
		return fmt.Errorf("berkas %s sudah ada", path)
	}
	_, err := d.Exec("VACUUM INTO ?", path)
	return err
}

// CheckBackup memastikan berkas cadangan utuh dan tidak lebih baru dari aplikasi ini (PRD FR-25).
// Berkas dibuka read-only.
func CheckBackup(path string) error {
	if _, err := os.Stat(path); err != nil {
		return err
	}
	d, err := sql.Open("sqlite", path)
	if err != nil {
		return err
	}
	defer d.Close()
	if _, err := d.Exec("PRAGMA query_only = ON"); err != nil {
		return err
	}

	var check string
	if err := d.QueryRow("PRAGMA integrity_check").Scan(&check); err != nil {
		return fmt.Errorf("berkas bukan database RekapJersey: %w", err)
	}
	if check != "ok" {
		return fmt.Errorf("integritas cadangan gagal: %s", check)
	}

	var version sql.NullInt64
	err = d.QueryRow("SELECT MAX(version_id) FROM goose_db_version WHERE is_applied = 1").Scan(&version)
	if err != nil {
		return errors.New("berkas bukan cadangan RekapJersey (tabel versi skema tidak ada)")
	}
	if version.Int64 > SchemaVersion {
		return fmt.Errorf("cadangan dibuat oleh versi skema %d; aplikasi ini hanya mengenal sampai %d", version.Int64, SchemaVersion)
	}
	return nil
}
