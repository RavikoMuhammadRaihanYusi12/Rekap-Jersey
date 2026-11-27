package db

import (
	"os"
	"path/filepath"
	"testing"
)

func TestBackupRoundTrip(t *testing.T) {
	dir := t.TempDir()
	d, err := Open(filepath.Join(dir, "live.db"))
	if err != nil {
		t.Fatal(err)
	}
	defer d.Close()
	if _, err := d.Exec(`INSERT INTO customers(name, created_at, updated_at) VALUES('Budi','x','x')`); err != nil {
		t.Fatal(err)
	}

	bak := filepath.Join(dir, "bak.db")
	if err := Backup(d, bak); err != nil {
		t.Fatal(err)
	}
	if err := CheckBackup(bak); err != nil {
		t.Fatalf("cadangan sehat ditolak: %v", err)
	}

	// isi cadangan sama dengan database asli
	copyDB, err := Open(bak)
	if err != nil {
		t.Fatal(err)
	}
	defer copyDB.Close()
	var n int
	if err := copyDB.QueryRow("SELECT COUNT(*) FROM customers").Scan(&n); err != nil || n != 1 {
		t.Fatalf("isi cadangan: %d baris, err %v", n, err)
	}

	// tidak menimpa berkas yang sudah ada
	if err := Backup(d, bak); err == nil {
		t.Fatal("backup ke berkas yang ada harus ditolak")
	}
}

func TestCheckBackupRejects(t *testing.T) {
	dir := t.TempDir()

	junk := filepath.Join(dir, "junk.db")
	if err := os.WriteFile(junk, []byte("bukan database sama sekali, isinya teks biasa yang panjang sekali"), 0o600); err != nil {
		t.Fatal(err)
	}
	if err := CheckBackup(junk); err == nil {
		t.Error("berkas teks biasa harus ditolak")
	}

	d, err := Open(filepath.Join(dir, "live.db"))
	if err != nil {
		t.Fatal(err)
	}
	defer d.Close()
	newer := filepath.Join(dir, "newer.db")
	if err := Backup(d, newer); err != nil {
		t.Fatal(err)
	}
	nd, err := Open(newer)
	if err != nil {
		t.Fatal(err)
	}
	if _, err := nd.Exec(`INSERT INTO goose_db_version(version_id, is_applied, tstamp) VALUES(99, 1, CURRENT_TIMESTAMP)`); err != nil {
		t.Fatal(err)
	}
	nd.Close()
	if err := CheckBackup(newer); err == nil {
		t.Error("cadangan dari skema lebih baru harus ditolak")
	}
}
