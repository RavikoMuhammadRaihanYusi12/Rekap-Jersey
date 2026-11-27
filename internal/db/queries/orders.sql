-- name: NextOrderSeq :one
INSERT INTO order_sequences (period, last_seq)
VALUES (sqlc.arg(period), 1)
ON CONFLICT (period) DO UPDATE SET last_seq = last_seq + 1
RETURNING last_seq;

-- name: CreateOrder :one
INSERT INTO orders (
  order_code, customer_id, order_date, due_date, status,
  total, paid_amount, shipping_address, notes, created_at, updated_at
) VALUES (
  sqlc.arg(order_code), sqlc.arg(customer_id), sqlc.arg(order_date), sqlc.narg(due_date), sqlc.arg(status),
  sqlc.arg(total), 0, sqlc.narg(shipping_address), sqlc.narg(notes), sqlc.arg(created_at), sqlc.arg(updated_at)
)
RETURNING *;

-- name: GetOrderByCode :one
SELECT o.*, c.name AS customer_name
FROM orders o
JOIN customers c ON c.id = o.customer_id
WHERE o.order_code = sqlc.arg(order_code);

-- name: UpdateOrderHeader :exec
UPDATE orders
SET customer_id = sqlc.arg(customer_id),
    order_date = sqlc.arg(order_date),
    due_date = sqlc.narg(due_date),
    total = sqlc.arg(total),
    shipping_address = sqlc.narg(shipping_address),
    notes = sqlc.narg(notes),
    updated_at = sqlc.arg(updated_at)
WHERE id = sqlc.arg(id);

-- name: UpdateOrderStatus :exec
UPDATE orders
SET status = sqlc.arg(status), updated_at = sqlc.arg(updated_at)
WHERE id = sqlc.arg(id);

-- name: SetOrderDeletedAt :exec
UPDATE orders
SET deleted_at = sqlc.narg(deleted_at), updated_at = sqlc.arg(updated_at)
WHERE id = sqlc.arg(id);

-- name: DeleteOrderItems :exec
DELETE FROM order_items WHERE order_id = sqlc.arg(order_id);

-- name: CreateOrderItem :exec
INSERT INTO order_items (
  order_id, model_name, size, player_name, player_number,
  material, print_type, qty, unit_price, line_total, notes,
  sleeve, collar, buttons, bonus_qty
) VALUES (
  sqlc.arg(order_id), sqlc.arg(model_name), sqlc.arg(size), sqlc.narg(player_name), sqlc.narg(player_number),
  sqlc.narg(material), sqlc.narg(print_type), sqlc.arg(qty), sqlc.arg(unit_price), sqlc.arg(line_total), sqlc.narg(notes),
  sqlc.arg(sleeve), sqlc.arg(collar), sqlc.narg(buttons), sqlc.arg(bonus_qty)
);

-- name: ListOrderItems :many
SELECT * FROM order_items WHERE order_id = sqlc.arg(order_id) ORDER BY id;

-- name: CountActiveOrders :one
SELECT COUNT(*) FROM orders o
JOIN customers c ON c.id = o.customer_id
WHERE o.deleted_at IS NULL
  AND (sqlc.narg(status) IS NULL OR o.status = sqlc.narg(status))
  AND (sqlc.narg(pattern) IS NULL OR o.order_code LIKE sqlc.narg(pattern) OR c.name LIKE sqlc.narg(pattern));

-- name: ListActiveOrders :many
SELECT o.*, c.name AS customer_name
FROM orders o
JOIN customers c ON c.id = o.customer_id
WHERE o.deleted_at IS NULL
  AND (sqlc.narg(status) IS NULL OR o.status = sqlc.narg(status))
  AND (sqlc.narg(pattern) IS NULL OR o.order_code LIKE sqlc.narg(pattern) OR c.name LIKE sqlc.narg(pattern))
ORDER BY o.order_date DESC, o.id DESC
LIMIT sqlc.arg(page_limit) OFFSET sqlc.arg(page_offset);

-- name: GetOrderByID :one
SELECT * FROM orders WHERE id = sqlc.arg(id);

-- name: SetOrderPaid :exec
UPDATE orders
SET paid_amount = sqlc.arg(paid_amount), updated_at = sqlc.arg(updated_at)
WHERE id = sqlc.arg(id);
