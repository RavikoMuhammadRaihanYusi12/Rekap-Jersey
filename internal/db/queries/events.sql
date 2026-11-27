-- name: InsertOrderEvent :exec
INSERT INTO order_events (order_id, event_type, from_status, to_status, payload_json, created_at)
VALUES (sqlc.arg(order_id), sqlc.arg(event_type), sqlc.narg(from_status), sqlc.narg(to_status), sqlc.narg(payload_json), sqlc.arg(created_at));

-- name: ListOrderEvents :many
SELECT * FROM order_events WHERE order_id = sqlc.arg(order_id) ORDER BY created_at, id;
