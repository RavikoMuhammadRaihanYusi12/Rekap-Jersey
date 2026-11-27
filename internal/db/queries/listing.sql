-- name: ListTrashedOrders :many
SELECT o.id, o.order_code, c.name AS customer_name, o.total, o.deleted_at
FROM orders o
JOIN customers c ON c.id = o.customer_id
WHERE o.deleted_at IS NOT NULL
ORDER BY o.deleted_at DESC;

-- name: ListPaymentsByOrder :many
SELECT * FROM payments WHERE order_id = sqlc.arg(order_id) ORDER BY paid_at, id;
