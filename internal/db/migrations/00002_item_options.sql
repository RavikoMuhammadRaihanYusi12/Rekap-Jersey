-- +goose Up
ALTER TABLE order_items ADD COLUMN sleeve TEXT NOT NULL DEFAULT 'PENDEK' CHECK (sleeve IN ('PANJANG','PENDEK','TANPA'));
ALTER TABLE order_items ADD COLUMN collar TEXT NOT NULL DEFAULT 'BIASA' CHECK (collar IN ('BIASA','POLO','KARET'));
ALTER TABLE order_items ADD COLUMN buttons TEXT;
ALTER TABLE order_items ADD COLUMN bonus_qty INTEGER NOT NULL DEFAULT 0 CHECK (bonus_qty >= 0);

-- +goose Down
ALTER TABLE order_items DROP COLUMN bonus_qty;
ALTER TABLE order_items DROP COLUMN buttons;
ALTER TABLE order_items DROP COLUMN collar;
ALTER TABLE order_items DROP COLUMN sleeve;
