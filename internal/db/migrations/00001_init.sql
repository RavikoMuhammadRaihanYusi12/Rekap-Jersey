-- +goose Up
CREATE TABLE customers (
  id          INTEGER PRIMARY KEY,
  name        TEXT NOT NULL,
  phone       TEXT,
  address     TEXT,
  notes       TEXT,
  created_at  TEXT NOT NULL,
  updated_at  TEXT NOT NULL,
  deleted_at  TEXT
);

CREATE TABLE orders (
  id               INTEGER PRIMARY KEY,
  order_code       TEXT NOT NULL UNIQUE,
  customer_id      INTEGER NOT NULL REFERENCES customers(id),
  order_date       TEXT NOT NULL,
  due_date         TEXT,
  status           TEXT NOT NULL CHECK (status IN ('BARU','DIPROSES','SIAP_DIAMBIL','SELESAI','BATAL')),
  total            INTEGER NOT NULL CHECK (total >= 0),
  paid_amount      INTEGER NOT NULL DEFAULT 0 CHECK (paid_amount >= 0),
  shipping_address TEXT,
  notes            TEXT,
  created_at       TEXT NOT NULL,
  updated_at       TEXT NOT NULL,
  deleted_at       TEXT
);

CREATE TABLE order_items (
  id            INTEGER PRIMARY KEY,
  order_id      INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  model_name    TEXT NOT NULL,
  size          TEXT NOT NULL,
  player_name   TEXT,
  player_number TEXT,
  material      TEXT,
  print_type    TEXT,
  qty           INTEGER NOT NULL CHECK (qty >= 1),
  unit_price    INTEGER NOT NULL CHECK (unit_price >= 0),
  line_total    INTEGER NOT NULL CHECK (line_total >= 0),
  notes         TEXT
);

CREATE TABLE payments (
  id         INTEGER PRIMARY KEY,
  order_id   INTEGER NOT NULL REFERENCES orders(id),
  amount     INTEGER NOT NULL CHECK (amount > 0),
  method     TEXT NOT NULL CHECK (method IN ('TUNAI','TRANSFER','LAINNYA')),
  paid_at    TEXT NOT NULL,
  note       TEXT,
  voided_at  TEXT
);

-- append-only: hanya INSERT
CREATE TABLE order_events (
  id           INTEGER PRIMARY KEY,
  order_id     INTEGER NOT NULL REFERENCES orders(id),
  event_type   TEXT NOT NULL,
  from_status  TEXT,
  to_status    TEXT,
  payload_json TEXT,
  created_at   TEXT NOT NULL
);

CREATE TABLE order_sequences (
  period   TEXT PRIMARY KEY,
  last_seq INTEGER NOT NULL
);

CREATE INDEX idx_orders_status_date  ON orders(status, order_date);
CREATE INDEX idx_orders_due          ON orders(due_date) WHERE deleted_at IS NULL;
CREATE INDEX idx_orders_customer     ON orders(customer_id);
CREATE INDEX idx_items_order         ON order_items(order_id);
CREATE INDEX idx_payments_order      ON payments(order_id);
CREATE INDEX idx_events_order_time   ON order_events(order_id, created_at);
CREATE INDEX idx_events_time         ON order_events(created_at);

-- +goose StatementBegin
CREATE TRIGGER trg_events_no_update BEFORE UPDATE ON order_events
BEGIN SELECT RAISE(ABORT, 'order_events is append-only'); END;
-- +goose StatementEnd

-- +goose StatementBegin
CREATE TRIGGER trg_events_no_delete BEFORE DELETE ON order_events
BEGIN SELECT RAISE(ABORT, 'order_events is append-only'); END;
-- +goose StatementEnd

-- +goose Down
DROP TRIGGER IF EXISTS trg_events_no_delete;
DROP TRIGGER IF EXISTS trg_events_no_update;
DROP INDEX IF EXISTS idx_events_time;
DROP INDEX IF EXISTS idx_events_order_time;
DROP INDEX IF EXISTS idx_payments_order;
DROP INDEX IF EXISTS idx_items_order;
DROP INDEX IF EXISTS idx_orders_customer;
DROP INDEX IF EXISTS idx_orders_due;
DROP INDEX IF EXISTS idx_orders_status_date;
DROP TABLE IF EXISTS order_sequences;
DROP TABLE IF EXISTS order_events;
DROP TABLE IF EXISTS payments;
DROP TABLE IF EXISTS order_items;
DROP TABLE IF EXISTS orders;
DROP TABLE IF EXISTS customers;
