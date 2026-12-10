package finance

import (
	"context"
	"errors"
	"testing"
	"time"
	"uuid"
)

type monthlyRangeRepo struct {
	*memoryRepo
	start, end time.Time
}

func (r *monthlyRangeRepo) ListTransactionsBetween(_ context.Context, _ uuid.UUID, start, end time.Time) ([]Transaction, error) {
	r.start, r.end = start, end
	return []Transaction{}, nil
}

func TestMonthlyTransactionRange(t *testing.T) {
	ctx := context.Background()
	id := uuid.New()
	repo := &monthlyRangeRepo{memoryRepo: newMemoryRepo()}
	repo.accounts = []Account{{ID: id}}
	service := NewService(repo, time.Now)
	if _, err := service.ListTransactionsInMonth(ctx, id, "2028-02"); err != nil {
		t.Fatal(err)
	}
	if repo.start.Format(DateLayout) != "2028-02-01" || repo.end.Format(DateLayout) != "2028-03-01" {
		t.Fatalf("wrong leap-month range: %v %v", repo.start, repo.end)
	}
	if _, err := service.ListTransactionsInMonth(ctx, uuid.New(), "2028-02"); !errors.Is(err, ErrAccountNotFound) {
		t.Fatalf("missing account error = %v", err)
	}
	for _, month := range []string{"2026-13", "2026-2", "0000-01", "bad"} {
		if _, err := service.ListTransactionsInMonth(ctx, id, month); !errors.Is(err, ErrInvalidMonth) {
			t.Fatalf("invalid month %s: %v", month, err)
		}
	}
}

func TestMonthlyTransactionMemoryCompatibility(t *testing.T) {
	id := uuid.New()
	repo := newMemoryRepo()
	repo.accounts = []Account{{ID: id}}
	for _, date := range []string{"2028-01-31", "2028-02-01", "2028-02-29", "2028-03-01"} {
		day, _ := time.Parse(DateLayout, date)
		repo.transactions = append(repo.transactions, Transaction{ID: uuid.New(), AccountID: id, OccurredOn: day})
	}
	service := NewService(repo, time.Now)
	filtered, err := service.ListTransactionsInMonth(context.Background(), id, "2028-02")
	if err != nil || len(filtered) != 2 || filtered[0].OccurredOn.Format(DateLayout) != "2028-02-29" {
		t.Fatalf("filtered records = %+v, %v", filtered, err)
	}
	all, err := service.ListTransactions(context.Background(), id)
	if err != nil || len(all) != 4 {
		t.Fatalf("unfiltered compatibility = %d, %v", len(all), err)
	}
}
