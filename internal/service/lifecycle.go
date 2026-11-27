package service

import (
	"context"
	"database/sql"
	"errors"

	"rekapjersey/internal/repository"
)

// loadOrder mengambil pesanan termasuk yang ada di Sampah.
func loadOrder(ctx context.Context, q *repository.Queries, code string) (repository.GetOrderByCodeRow, error) {
	o, err := q.GetOrderByCode(ctx, code)
	if errors.Is(err, sql.ErrNoRows) {
		return o, ErrNotFound
	}
	return o, err
}

// Delete memindahkan pesanan ke Sampah (soft delete, PRD FR-08).
func (s *Service) Delete(ctx context.Context, code string) error {
	now := nowUTC()
	return s.write(ctx, func(q *repository.Queries) error {
		o, err := loadOrder(ctx, q, code)
		if err != nil {
			return err
		}
		if o.DeletedAt.Valid {
			return ErrNotFound
		}
		if err := q.SetOrderDeletedAt(ctx, repository.SetOrderDeletedAtParams{
			DeletedAt: nullStr(now), UpdatedAt: now, ID: o.ID,
		}); err != nil {
			return err
		}
		return q.InsertOrderEvent(ctx, repository.InsertOrderEventParams{
			OrderID: o.ID, EventType: "ORDER_DELETED", CreatedAt: now,
		})
	})
}

// Restore mengembalikan pesanan dari Sampah.
func (s *Service) Restore(ctx context.Context, code string) error {
	now := nowUTC()
	return s.write(ctx, func(q *repository.Queries) error {
		o, err := loadOrder(ctx, q, code)
		if err != nil {
			return err
		}
		if !o.DeletedAt.Valid {
			return ErrInvalidTransition
		}
		if err := q.SetOrderDeletedAt(ctx, repository.SetOrderDeletedAtParams{
			DeletedAt: sql.NullString{}, UpdatedAt: now, ID: o.ID,
		}); err != nil {
			return err
		}
		return q.InsertOrderEvent(ctx, repository.InsertOrderEventParams{
			OrderID: o.ID, EventType: "ORDER_RESTORED", CreatedAt: now,
		})
	})
}
