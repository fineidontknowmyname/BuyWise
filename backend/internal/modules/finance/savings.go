package finance

import (
	"context"
	"errors"
	"fmt"
	"net/http"
	"uuid"

	"github.com/jackc/pgx/v5"
	"selfemi/internal/platform/database"
	"selfemi/internal/platform/httpjson"
)

type savingsSource struct {
	Mode      string `json:"mode"`
	AccountID string `json:"accountId"`
}

func (s *Store) reportedSavingsAccount(ctx context.Context) (string, error) {
	var id string
	db := database.Scoped(ctx, s.pool)
	err := db.QueryRow(ctx, `SELECT account_id::text FROM finance.reported_savings`).Scan(&id)
	if err == nil {
		return id, nil
	}
	if !errors.Is(err, pgx.ErrNoRows) {
		return "", err
	}
	accountID := uuid.NewV7()
	if err := s.CreateAccount(ctx, Account{ID: accountID, Name: "Savings balance " + accountID.String(), CreatedAt: s.today().UTC()}); err != nil {
		return "", err
	}
	if _, err := db.Exec(ctx, `INSERT INTO finance.reported_savings(account_id) VALUES ($1::uuid)`, accountID.String()); err != nil {
		return "", err
	}
	if err := s.designate(ctx, accountID, "general_savings"); err != nil {
		return "", err
	}
	return accountID.String(), nil
}

func (h foundationHandler) putSavings(w http.ResponseWriter, r *http.Request) {
	var input struct {
		Revision    int    `json:"revision"`
		Mode        string `json:"mode"`
		AccountID   string `json:"accountId"`
		AmountPaise *int64 `json:"amountPaise"`
		Confirmed   bool   `json:"confirmed"`
	}
	if httpjson.Decode(w, r, &input) != nil || !input.Confirmed || (input.Mode != "reported" && input.Mode != "account") ||
		(input.Mode == "reported" && (input.AmountPaise == nil || *input.AmountPaise < 0 || *input.AmountPaise > MaxAmountPaise)) {
		httpjson.WriteError(w, 400, "invalid_savings", "Enter your current savings and confirm that bills, spending and emergency money are excluded.")
		return
	}
	ctx := r.Context()
	if err := database.LockPlanning(ctx, h.store.pool); err != nil {
		h.fail(w, err)
		return
	}
	profile, err := h.store.loadProfile(ctx)
	if err != nil {
		h.fail(w, err)
		return
	}
	if profile.Revision != input.Revision {
		h.fail(w, errProfileConflict)
		return
	}
	id := input.AccountID
	if input.Mode == "reported" {
		id, err = h.store.reportedSavingsAccount(ctx)
		if err != nil {
			h.fail(w, err)
			return
		}
	}
	parsed, err := uuid.Parse(id)
	if err != nil {
		h.fail(w, ErrAccountNotFound)
		return
	}
	id = parsed.String()
	day := h.today().In(businessZone).Format(DateLayout)
	accounts, err := h.store.accountSummaries(ctx, &day)
	if err != nil {
		h.fail(w, err)
		return
	}
	purposes, err := h.store.designations(ctx)
	if err != nil {
		h.fail(w, err)
		return
	}
	var current *AccountSummary
	for i := range accounts {
		if accounts[i].ID == parsed {
			current = &accounts[i]
		}
	}
	if current == nil || purposes[id] == "emergency_reserve" || (input.Mode == "account" && current.ReportedSavings) {
		httpjson.WriteError(w, 400, "invalid_savings_account", "Choose one of your accounts containing savings only, outside emergency reserves.")
		return
	}
	reservations := map[string]int64{}
	if h.store.reservations != nil {
		reservations, err = h.store.reservations(ctx)
		if err != nil {
			h.fail(w, err)
			return
		}
	}
	for account, amount := range reservations {
		if account != id && amount > 0 {
			httpjson.WriteError(w, 409, "savings_source_reserved", "Other accounts still have money assigned to goals or pending purchase surplus. Release those assignments before switching your savings source.")
			return
		}
	}
	balance := current.BalancePaise
	if input.Mode == "reported" {
		balance = *input.AmountPaise
	}
	if balance < reservations[id] {
		httpjson.WriteError(w, 409, "savings_below_allocations", fmt.Sprintf("Release or reassign ₹%.2f from goal savings or pending purchase surplus before saving this lower balance. Your assigned savings are ₹%.2f.", float64(reservations[id]-balance)/100, float64(reservations[id])/100))
		return
	}
	if input.Mode == "reported" && balance != current.BalancePaise {
		if _, err := database.Scoped(ctx, h.store.pool).Exec(ctx, `INSERT INTO finance.savings_adjustments(account_id,delta_paise,occurred_on) VALUES ($1::uuid,$2,$3::date)`, id, balance-current.BalancePaise, day); err != nil {
			h.fail(w, err)
			return
		}
	}
	profile.Savings = &savingsSource{Mode: input.Mode, AccountID: id}
	if err := h.store.designate(ctx, parsed, "general_savings"); err != nil {
		h.fail(w, err)
		return
	}
	if _, err := h.store.saveProfile(ctx, profile); err != nil {
		h.fail(w, err)
		return
	}
	w.WriteHeader(204)
}
