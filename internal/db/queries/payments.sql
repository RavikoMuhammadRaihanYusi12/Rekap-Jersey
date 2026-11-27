-- name: CreatePayment :one
INSERT INTO payments (order_id, amount, method, paid_at, note)
VALUES (sqlc.arg(order_id), sqlc.arg(amount), sqlc.arg(method), sqlc.arg(paid_at), sqlc.narg(note))
RETURNING *;

-- name: GetPayment :one
SELECT * FROM payments WHERE id = sqlc.arg(id);

-- name: MarkPaymentVoided :exec
UPDATE payments SET voided_at = sqlc.narg(voided_at) WHERE id = sqlc.arg(id);

-- name: SumActivePayments :one
SELECT CAST(COALESCE(SUM(amount), 0) AS INTEGER) AS paid
FROM payments
WHERE order_id = sqlc.arg(order_id) AND voided_at IS NULL;
