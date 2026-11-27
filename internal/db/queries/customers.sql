-- name: FindCustomerByName :one
SELECT * FROM customers
WHERE name = sqlc.arg(name) AND deleted_at IS NULL
LIMIT 1;

-- name: CreateCustomer :one
INSERT INTO customers (name, created_at, updated_at)
VALUES (sqlc.arg(name), sqlc.arg(created_at), sqlc.arg(updated_at))
RETURNING *;
