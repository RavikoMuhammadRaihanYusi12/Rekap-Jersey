-- name: PeriodOrderCount :one
SELECT CAST(COUNT(*) AS INTEGER) FROM orders
WHERE deleted_at IS NULL AND status <> 'BATAL'
  AND order_date >= sqlc.arg(from_date) AND order_date <= sqlc.arg(to_date);

-- name: PeriodRevenue :one
SELECT CAST(COALESCE(SUM(total), 0) AS INTEGER) FROM orders
WHERE deleted_at IS NULL AND status <> 'BATAL'
  AND order_date >= sqlc.arg(from_date) AND order_date <= sqlc.arg(to_date);

-- name: PeriodCashIn :one
SELECT CAST(COALESCE(SUM(p.amount), 0) AS INTEGER) FROM payments p
JOIN orders o ON o.id = p.order_id
WHERE p.voided_at IS NULL AND o.deleted_at IS NULL
  AND p.paid_at >= sqlc.arg(from_date) AND p.paid_at <= sqlc.arg(to_date);

-- name: TotalReceivable :one
SELECT CAST(COALESCE(SUM(MAX(total - paid_amount, 0)), 0) AS INTEGER) FROM orders
WHERE deleted_at IS NULL AND status <> 'BATAL';

-- name: CountEvents :one
SELECT CAST(COUNT(*) AS INTEGER) FROM order_events
WHERE (sqlc.narg(event_type) IS NULL OR event_type = sqlc.narg(event_type));

-- name: ListEvents :many
SELECT e.id, e.order_id, o.order_code, e.event_type, e.from_status, e.to_status, e.created_at, e.payload_json
FROM order_events e
JOIN orders o ON o.id = e.order_id
WHERE (sqlc.narg(event_type) IS NULL OR e.event_type = sqlc.narg(event_type))
ORDER BY e.created_at DESC, e.id DESC
LIMIT sqlc.arg(page_limit) OFFSET sqlc.arg(page_offset);

-- name: ListCustomerSummaries :many
SELECT c.name, CAST(COUNT(o.id) AS INTEGER) AS order_count,
       CAST(COALESCE(SUM(MAX(o.total - o.paid_amount, 0)), 0) AS INTEGER) AS receivable
FROM customers c
JOIN orders o ON o.customer_id = c.id AND o.deleted_at IS NULL AND o.status <> 'BATAL'
WHERE c.deleted_at IS NULL
GROUP BY c.id, c.name
ORDER BY c.name;

-- name: ExportItemsInRange :many
SELECT o.order_code, o.order_date, c.name AS customer_name, o.status,
       i.model_name, i.size, i.player_name, i.player_number, i.material, i.print_type,
       i.qty, i.unit_price, i.line_total
FROM order_items i
JOIN orders o ON o.id = i.order_id
JOIN customers c ON c.id = o.customer_id
WHERE o.deleted_at IS NULL
  AND o.order_date >= sqlc.arg(from_date) AND o.order_date <= sqlc.arg(to_date)
ORDER BY o.order_date, o.order_code, i.id;
