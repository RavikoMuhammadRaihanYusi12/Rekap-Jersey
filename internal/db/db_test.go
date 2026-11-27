package db

import (
	"path/filepath"
	"testing"
)

func TestOpenPragmaAndAppendOnly(t *testing.T) {
	d, err := Open(filepath.Join(t.TempDir(), "t.db"))
	if err != nil {
		t.Fatal(err)
	}
	defer d.Close()

	var mode string
	if err := d.QueryRow("PRAGMA journal_mode").Scan(&mode); err != nil || mode != "wal" {
		t.Fatalf("journal_mode = %q, err %v", mode, err)
	}
	var fk int
	if err := d.QueryRow("PRAGMA foreign_keys").Scan(&fk); err != nil || fk != 1 {
		t.Fatalf("foreign_keys = %d, err %v", fk, err)
	}

	for _, q := range []string{
		`INSERT INTO customers(name, created_at, updated_at) VALUES('A','x','x')`,
		`INSERT INTO orders(order_code, customer_id, order_date, status, total, created_at, updated_at) VALUES('JRS-202611-0001',1,'2026-11-22','BARU',0,'x','x')`,
		`INSERT INTO order_events(order_id, event_type, created_at) VALUES(1,'ORDER_CREATED','x')`,
	} {
		if _, err := d.Exec(q); err != nil {
			t.Fatal(err)
		}
	}
	if _, err := d.Exec(`UPDATE order_events SET event_type='X'`); err == nil {
		t.Fatal("UPDATE order_events lolos, seharusnya ditolak trigger")
	}
	if _, err := d.Exec(`DELETE FROM order_events`); err == nil {
		t.Fatal("DELETE order_events lolos, seharusnya ditolak trigger")
	}
}
